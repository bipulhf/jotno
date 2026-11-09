import { families, members, users } from '@jotno/db/schema/identity'
import { doctors, followUps, prescriptionItems, records } from '@jotno/db/schema/records'
import { vaccineScheduleItems } from '@jotno/db/schema/reference'
import { reminderDeliveries, reminderRecipients, reminders } from '@jotno/db/schema/reminders'
import { clock } from '@jotno/shared/clock'
import { toLocalDate } from '@jotno/shared/dates'
import {
  DEFAULT_SLOTS,
  followUpSchedule,
  medicineSchedule,
  nextOccurrence,
  occurrences,
  type ReminderSchedule,
  type ReminderSlots,
  vaccineSchedule,
} from '@jotno/shared/reminders/schedule'
import { parseDosePattern } from '@jotno/shared/rx/dose'
import type { ReminderDto, ReminderKind } from '@jotno/shared/types/reminders'
import { and, eq, inArray, isNull, lte, or, type SQL } from 'drizzle-orm'
import { type Actor, isFamilyAdmin } from '../authz/actor'
import { canManageRecordsOf, visibleRecordsWhere } from '../authz/records'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { logger } from '../logger'
import { familyMember } from './labs'
import { notify } from './notify'
import { reminderContent } from './reminder-content'
import { memberVaccines } from './vaccines'

type Row = typeof reminders.$inferSelect

async function slotsOf(familyId: string): Promise<ReminderSlots> {
  const [f] = await db().select({ s: families.reminderSlots }).from(families).where(eq(families.id, familyId))
  return { ...DEFAULT_SLOTS, ...(f?.s ?? {}) } as ReminderSlots
}

/** Recipients are login members of the family (01 §8); default = the patient if they log in, else the creator. */
async function resolveRecipients(
  actor: Actor,
  memberId: string,
  requestedMembers: string[] | undefined,
): Promise<string[]> {
  const fam = await db()
    .select({ userId: members.userId, memberId: members.id })
    .from(members)
    .where(eq(members.familyId, actor.familyId))
  if (requestedMembers?.length) {
    const users = requestedMembers.map((m) => fam.find((x) => x.memberId === m)?.userId ?? null)
    if (users.some((u) => u === null))
      throw new AppError(400, 'VALIDATION_FAILED', 'Reminders can only go to members who log in')
    return [...new Set(users as string[])]
  }
  const patient = fam.find((l) => l.memberId === memberId)?.userId
  return [patient ?? actor.userId]
}

async function insertReminder(
  actor: Actor,
  r: {
    kind: ReminderKind
    memberId: string
    title: string
    body?: string | null
    schedule: ReminderSchedule
    prescriptionItemId?: string | null
    followUpId?: string | null
    vaccinationScheduleItemId?: string | null
    recordId?: string | null
  },
  recipients: string[],
): Promise<string> {
  const now = clock.now()
  return db().transaction(async (tx) => {
    const [row] = await tx
      .insert(reminders)
      .values({
        familyId: actor.familyId,
        memberId: r.memberId,
        kind: r.kind,
        title: r.title,
        body: r.body ?? null,
        schedule: r.schedule,
        prescriptionItemId: r.prescriptionItemId ?? null,
        followUpId: r.followUpId ?? null,
        vaccinationScheduleItemId: r.vaccinationScheduleItemId ?? null,
        recordId: r.recordId ?? null,
        createdByUserId: actor.userId,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: reminders.id })
    if (!row) throw new Error('reminder insert failed')
    await tx.insert(reminderRecipients).values(recipients.map((userId) => ({ reminderId: row.id, userId })))
    return row.id
  })
}

async function editableMember(actor: Actor, memberId: string) {
  const m = await familyMember(actor, memberId)
  if (!canManageRecordsOf(actor, m)) throw new AppError(403, 'FORBIDDEN', 'Cannot set reminders for this member')
  return m
}

/** Medicines and follow-up of a confirmed record → reminders (accepted from the post-confirm sheet or record page). */
export async function remindersFromRecord(
  actor: Actor,
  recordId: string,
  input: { prescriptionItemIds: string[]; followUp: boolean; recipientMemberIds?: string[] | undefined },
): Promise<string[]> {
  const [rec] = await db()
    .select()
    .from(records)
    .where(and(eq(records.id, recordId), visibleRecordsWhere(actor)) as SQL)
  if (!rec) throw notFound()
  await editableMember(actor, rec.memberId)
  const recipients = await resolveRecipients(actor, rec.memberId, input.recipientMemberIds)
  const today = toLocalDate(clock.now())
  const ids: string[] = []
  if (input.prescriptionItemIds.length) {
    const items = await db()
      .select()
      .from(prescriptionItems)
      .where(and(eq(prescriptionItems.recordId, recordId), inArray(prescriptionItems.id, input.prescriptionItemIds)))
    if (items.length !== new Set(input.prescriptionItemIds).size) throw notFound()
    for (const it of items) {
      const schedule = medicineSchedule({
        slots: parseDosePattern(it.dosePattern ?? it.rawText)?.slots ?? [],
        startDate: it.startDate,
        endDate: it.endDate,
        isContinuing: it.isContinuing,
        today,
      })
      if (!schedule) continue
      const title = it.brand ? `${it.brand}${it.strength ? ` ${it.strength}` : ''}` : it.rawText
      ids.push(
        await insertReminder(
          actor,
          { kind: 'medicine', memberId: rec.memberId, title, schedule, prescriptionItemId: it.id, recordId },
          recipients,
        ),
      )
    }
  }
  if (input.followUp) {
    const [f] = await db().select().from(followUps).where(eq(followUps.recordId, recordId))
    const schedule = f ? followUpSchedule(f.dueDate, clock.now()) : null
    if (f && schedule)
      ids.push(
        await insertReminder(
          actor,
          { kind: 'follow_up', memberId: rec.memberId, title: f.note ?? 'Follow-up', schedule, followUpId: f.id },
          recipients,
        ),
      )
  }
  return ids
}

/** "Remind me" on an EPI visit: 09:00 the day before (01 §8). */
export async function vaccineReminder(
  actor: Actor,
  memberId: string,
  scheduleItemId: string,
  recipientMemberIds?: string[],
): Promise<string> {
  await editableMember(actor, memberId)
  const v = await memberVaccines(actor, memberId)
  const dose = v.schedule.find((d) => d.scheduleItemId === scheduleItemId)
  if (!dose) throw notFound()
  const schedule = vaccineSchedule(dose.dueDate, clock.now())
  if (!schedule) throw new AppError(400, 'VALIDATION_FAILED', 'This dose is not in the future')
  return insertReminder(
    actor,
    { kind: 'vaccine', memberId, title: dose.label.en, schedule, vaccinationScheduleItemId: scheduleItemId },
    await resolveRecipients(actor, memberId, recipientMemberIds),
  )
}

export async function customReminder(
  actor: Actor,
  input: {
    memberId: string
    /** A doctor visit the user adds by hand is a follow-up without a record behind it. */
    kind?: 'custom' | 'follow_up' | undefined
    title: string
    body?: string | null | undefined
    schedule: ReminderSchedule
    recipientMemberIds?: string[] | undefined
  },
): Promise<string> {
  await editableMember(actor, input.memberId)
  if (input.schedule.type === 'slots')
    throw new AppError(400, 'VALIDATION_FAILED', 'Custom reminders use a time or a repeat')
  return insertReminder(
    actor,
    {
      kind: input.kind ?? 'custom',
      memberId: input.memberId,
      title: input.title,
      body: input.body ?? null,
      schedule: input.schedule,
    },
    await resolveRecipients(actor, input.memberId, input.recipientMemberIds),
  )
}

/** Reminders the actor may see: their family's, minus those tied to records they can't see. */
async function visibleRows(actor: Actor, id?: string) {
  const conds: SQL[] = [eq(reminders.familyId, actor.familyId)]
  if (id) conds.push(eq(reminders.id, id))
  const rows = await db()
    .select()
    .from(reminders)
    .where(and(...conds))
  const recIds = [...new Set(rows.map((r) => r.recordId).filter((x): x is string => x !== null))]
  const visible = recIds.length
    ? new Set(
        (
          await db()
            .select({ id: records.id })
            .from(records)
            .where(and(inArray(records.id, recIds), visibleRecordsWhere(actor)) as SQL)
        ).map((x) => x.id),
      )
    : new Set<string>()
  return rows.filter((r) => r.recordId === null || visible.has(r.recordId))
}

export async function listReminders(actor: Actor): Promise<ReminderDto[]> {
  const rows = await visibleRows(actor)
  if (!rows.length) return []
  const slots = await slotsOf(actor.familyId)
  const recips = await db()
    .select({
      reminderId: reminderRecipients.reminderId,
      userId: reminderRecipients.userId,
      memberId: members.id,
      name: members.displayName,
    })
    .from(reminderRecipients)
    .leftJoin(members, eq(members.userId, reminderRecipients.userId))
    .where(
      inArray(
        reminderRecipients.reminderId,
        rows.map((x) => x.id),
      ),
    )
  const fam = await db().select().from(members).where(eq(members.familyId, actor.familyId))
  const now = clock.now()
  return rows
    .map((r) => {
      const after = r.pausedUntil && r.pausedUntil > now ? r.pausedUntil : now
      const next = r.active ? nextOccurrence(r.schedule, slots, after) : null
      const m = fam.find((x) => x.id === r.memberId)
      return {
        id: r.id,
        kind: r.kind,
        memberId: r.memberId,
        title: r.title,
        body: r.body,
        schedule: r.schedule,
        active: r.active,
        pausedUntil: r.pausedUntil?.toISOString() ?? null,
        next: next?.toISOString() ?? null,
        recipients: recips
          .filter((x) => x.reminderId === r.id)
          .map((x) => ({ userId: x.userId, memberId: x.memberId, name: x.name ?? '' })),
        recordId: r.recordId,
        canEdit: m ? canManageRecordsOf(actor, { ...m, role: m.role }) || r.createdByUserId === actor.userId : false,
      }
    })
    .sort((a, b) => (a.next ?? '9999').localeCompare(b.next ?? '9999'))
}

async function editable(actor: Actor, id: string): Promise<Row> {
  const [row] = await visibleRows(actor, id)
  if (!row) throw notFound()
  const m = await familyMember(actor, row.memberId)
  if (!canManageRecordsOf(actor, m) && row.createdByUserId !== actor.userId)
    throw new AppError(403, 'FORBIDDEN', 'Cannot change this reminder')
  return row
}

export async function updateReminder(
  actor: Actor,
  id: string,
  p: {
    title?: string | undefined
    active?: boolean | undefined
    pausedUntil?: string | null | undefined
    schedule?: ReminderSchedule | undefined
    recipientMemberIds?: string[] | undefined
  },
): Promise<void> {
  const r = await editable(actor, id)
  const patch: Partial<typeof reminders.$inferInsert> = { updatedAt: clock.now() }
  if (p.title !== undefined) patch.title = p.title
  if (p.active !== undefined) patch.active = p.active
  if (p.pausedUntil !== undefined) patch.pausedUntil = p.pausedUntil ? new Date(p.pausedUntil) : null
  if (p.schedule !== undefined) {
    if ((r.kind !== 'custom' && !(r.kind === 'follow_up' && !r.followUpId)) || p.schedule.type === 'slots')
      throw new AppError(400, 'VALIDATION_FAILED', 'Only custom reminders change their time here')
    patch.schedule = p.schedule
  }
  const recipients = p.recipientMemberIds ? await resolveRecipients(actor, r.memberId, p.recipientMemberIds) : null
  await db().transaction(async (tx) => {
    await tx.update(reminders).set(patch).where(eq(reminders.id, id))
    if (recipients) {
      await tx.delete(reminderRecipients).where(eq(reminderRecipients.reminderId, id))
      await tx.insert(reminderRecipients).values(recipients.map((userId) => ({ reminderId: id, userId })))
    }
  })
}

export async function deleteReminder(actor: Actor, id: string): Promise<void> {
  await editable(actor, id)
  await db().delete(reminders).where(eq(reminders.id, id))
}

/** "Snooze 15 min": one extra pending delivery for this reminder (01 §8). */
export async function snoozeReminder(familyId: string, id: string, minutes = 15): Promise<void> {
  const [r] = await db()
    .select({ id: reminders.id })
    .from(reminders)
    .where(and(eq(reminders.id, id), eq(reminders.familyId, familyId)))
  if (!r) throw notFound()
  const at = new Date(Math.ceil((clock.nowMs() + minutes * 60_000) / 60_000) * 60_000)
  await db()
    .insert(reminderDeliveries)
    .values({ reminderId: id, scheduledFor: at, status: 'pending', snooze: true })
    .onConflictDoNothing()
}

export async function setFamilySlots(actor: Actor, slots: ReminderSlots): Promise<ReminderSlots> {
  if (!isFamilyAdmin(actor)) throw new AppError(403, 'FORBIDDEN', 'Only family admins change reminder times')
  await db().update(families).set({ reminderSlots: slots }).where(eq(families.id, actor.familyId))
  return slots
}

// ── delivery ────────────────────────────────────────────────────────────────────────────────

/** How far back the minute tick looks, so a missed minute (deploy, restart) still delivers. */
const CATCH_UP_MS = 15 * 60_000

async function send(r: Row, at: Date): Promise<void> {
  const [member] = await db().select().from(members).where(eq(members.id, r.memberId))
  const rec = await db()
    .select({ userId: users.id, locale: users.locale, prefs: users.notificationPrefs })
    .from(reminderRecipients)
    .innerJoin(users, eq(users.id, reminderRecipients.userId))
    .where(eq(reminderRecipients.reminderId, r.id))
  let medicine = null
  if (r.prescriptionItemId) {
    const [it] = await db().select().from(prescriptionItems).where(eq(prescriptionItems.id, r.prescriptionItemId))
    if (it) {
      const dose = parseDosePattern(it.dosePattern ?? '')
      const slot = Object.entries(await slotsOf(r.familyId)).find(([, t]) => t === toTime(at))?.[0]
      const idx = slot && dose ? dose.slots.indexOf(slot as never) : -1
      const part = idx >= 0 ? dose?.parts.filter((p) => p > 0)[idx] : undefined
      medicine = {
        name: r.title,
        form: it.form,
        timing: it.timing,
        amount: part === undefined ? null : part === 0.5 ? '½' : String(part),
      }
    }
  }
  let followUp = null
  if (r.followUpId) {
    const [f] = await db()
      .select({ due: followUps.dueDate, doctor: doctors.name })
      .from(followUps)
      .innerJoin(records, eq(records.id, followUps.recordId))
      .leftJoin(doctors, eq(doctors.id, records.doctorId))
      .where(eq(followUps.id, r.followUpId))
    if (f) followUp = { dueDate: f.due, doctor: f.doctor }
  }
  let vaccineLabel = null
  if (r.vaccinationScheduleItemId) {
    const [v] = await db()
      .select()
      .from(vaccineScheduleItems)
      .where(eq(vaccineScheduleItems.id, r.vaccinationScheduleItemId))
    if (v) vaccineLabel = { en: v.labelEn, bn: v.labelBn }
  }
  const url =
    r.kind === 'medicine'
      ? `/app/family/${r.memberId}?tab=medicines`
      : r.kind === 'vaccine'
        ? `/app/family/${r.memberId}?tab=vaccines`
        : '/app/reminders'
  for (const u of rec) {
    if (u.prefs[r.kind] === false) continue
    const content = reminderContent(
      {
        kind: r.kind,
        title: r.title,
        body: r.body,
        memberName: member?.displayName ?? '',
        at,
        medicine,
        followUp,
        vaccineLabel,
      },
      u.locale,
    )
    await notify(u.userId, {
      ...content,
      url,
      tag: `reminder-${r.id}`,
      data: { reminderId: r.id, kind: r.kind },
      actions: [{ action: 'snooze', title: u.locale === 'bn' ? '১৫ মিনিট পরে' : 'Snooze 15 min' }],
    })
  }
}

const toTime = (d: Date) => new Date(d.getTime() + 6 * 3_600_000).toISOString().slice(11, 16)

/** `reminder_tick` (03 §7): every minute; each occurrence is delivered once thanks to the unique key. */
export async function reminderTick(now: Date = clock.now()): Promise<{ sent: number }> {
  const from = new Date(now.getTime() - CATCH_UP_MS)
  const active = await db()
    .select()
    .from(reminders)
    .where(and(eq(reminders.active, true), or(isNull(reminders.pausedUntil), lte(reminders.pausedUntil, now))) as SQL)
  let sent = 0
  const slotCache = new Map<string, ReminderSlots>()
  for (const r of active) {
    const slots = slotCache.get(r.familyId) ?? (await slotsOf(r.familyId))
    slotCache.set(r.familyId, slots)
    // never deliver occurrences from before the reminder existed
    const start = r.createdAt > from ? r.createdAt : from
    for (const at of occurrences(r.schedule, slots, start, now)) {
      const [claimed] = await db()
        .insert(reminderDeliveries)
        .values({ reminderId: r.id, scheduledFor: at, status: 'pending' })
        .onConflictDoNothing()
        .returning({ id: reminderDeliveries.id })
      if (!claimed) continue
      sent += await deliver(r, claimed.id, at)
    }
  }
  // snoozed occurrences
  const pending = await db()
    .select({ d: reminderDeliveries, r: reminders })
    .from(reminderDeliveries)
    .innerJoin(reminders, eq(reminders.id, reminderDeliveries.reminderId))
    .where(
      and(
        eq(reminderDeliveries.status, 'pending'),
        eq(reminderDeliveries.snooze, true),
        lte(reminderDeliveries.scheduledFor, now),
      ),
    )
  for (const { d, r } of pending) sent += await deliver(r, d.id, d.scheduledFor)
  return { sent }
}

async function deliver(r: Row, deliveryId: string, at: Date): Promise<number> {
  try {
    await send(r, at)
    await db()
      .update(reminderDeliveries)
      .set({ status: 'sent', sentAt: clock.now() })
      .where(eq(reminderDeliveries.id, deliveryId))
    return 1
  } catch (e) {
    logger().warn('reminder delivery failed', { reminderId: r.id, err: e instanceof Error ? e.message : 'error' })
    await db().update(reminderDeliveries).set({ status: 'failed' }).where(eq(reminderDeliveries.id, deliveryId))
    return 0
  }
}

/** Medicine reminders end with their course; stopping a medicine deactivates its reminders. */
export async function deactivateForItem(itemId: string): Promise<void> {
  await db()
    .update(reminders)
    .set({ active: false, updatedAt: clock.now() })
    .where(eq(reminders.prescriptionItemId, itemId))
}
