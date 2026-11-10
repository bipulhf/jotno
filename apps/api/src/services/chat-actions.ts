import { chatActions } from '@jotno/db/schema/chat'
import { members } from '@jotno/db/schema/identity'
import { records } from '@jotno/db/schema/records'
import { clock } from '@jotno/shared/clock'
import { emergencyContactSchema } from '@jotno/shared/schemas/sharing'
import type { ChatActionDto, ChatActionKind, ChatActionPreview } from '@jotno/shared/types/chat'
import { and, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import type { Actor } from '../authz/actor'
import { canManageRecordsOf, visibleRecordsWhere } from '../authz/records'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { updateCard } from './emergency'
import { familyMember } from './labs'
import { createPharmacyEntry } from './records'
import { customReminder } from './reminders'
import { createShare } from './shares'

const uuid = z.string().uuid()
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

const Schedule = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('once'),
    at: z
      .array(z.string().datetime({ offset: true }))
      .min(1)
      .max(10),
  }),
  z.object({
    type: z.literal('repeat'),
    every: z.enum(['day', 'week', 'month']),
    time: hhmm,
    start: date,
    end: date.nullable().optional(),
  }),
])

/** Tools that prepare a change for the user to confirm. Nothing is written to records until then. */
export const ACTION_TOOLS = {
  propose_reminder: {
    kind: 'reminder',
    description:
      'Prepare a reminder (a medicine time or a doctor visit) for a member. Times are Asia/Dhaka; ' +
      "'once' takes ISO date-times with +06:00, 'repeat' takes HH:MM and start/end dates. The user confirms it.",
    args: z.object({
      member_id: uuid,
      title: z.string().trim().min(1).max(120),
      body: z.string().trim().max(300).nullable().optional(),
      schedule: Schedule,
    }),
  },
  propose_share_link: {
    kind: 'share_link',
    description:
      'Prepare a private link to show a doctor selected records of one member (record ids from earlier tool ' +
      'results). The user confirms it.',
    args: z.object({
      member_id: uuid,
      record_ids: z.array(uuid).min(1).max(20),
      expires_in: z.enum(['1h', '24h', '7d']).default('24h'),
      include_summary: z.boolean().default(false),
    }),
  },
  propose_emergency_update: {
    kind: 'emergency_update',
    description:
      "Prepare a change to a member's emergency card: the note, the emergency contacts (full list, at most 3) " +
      'or the medicines it lists. Only include what changes. The user confirms it.',
    args: z.object({
      member_id: uuid,
      note: z.string().trim().max(300).nullable().optional(),
      contacts: z
        .array(
          z.object({
            name: z.string().trim().min(1).max(80),
            relation: z.string().trim().max(40),
            phone: z.string().trim().min(5).max(24),
          }),
        )
        .max(3)
        .optional(),
      medicines: z.array(z.string().trim().min(1).max(120)).max(20).nullable().optional(),
    }),
  },
  propose_pharmacy_entry: {
    kind: 'pharmacy_entry',
    description:
      'Prepare a pharmacy medicine entry (medicines bought without a prescription) for a member. The user confirms it.',
    args: z.object({
      member_id: uuid,
      date,
      medicines: z.array(z.string().trim().min(1).max(120)).min(1).max(20),
    }),
  },
} as const

export type ActionToolName = keyof typeof ACTION_TOOLS
export const isActionTool = (name: string): name is ActionToolName => name in ACTION_TOOLS

type Row = typeof chatActions.$inferSelect

async function previewOf(actor: Actor, kind: ChatActionKind, p: Record<string, unknown>): Promise<ChatActionPreview> {
  if (kind === 'reminder') {
    const s = p.schedule as Extract<ChatActionPreview, { kind: 'reminder' }>['schedule']
    return { kind, title: String(p.title), body: (p.body as string | null) ?? null, schedule: s }
  }
  if (kind === 'share_link') {
    const ids = p.recordIds as string[]
    const rows = await db()
      .select({ id: records.id, title: records.title, date: records.recordDate })
      .from(records)
      .where(and(visibleRecordsWhere(actor), inArray(records.id, ids)))
    return {
      kind,
      records: rows.map((r) => ({ id: r.id, title: r.title ?? '', date: r.date })),
      expiresIn: String(p.expiresIn),
      includeSummary: Boolean(p.includeSummary),
    }
  }
  if (kind === 'emergency_update') {
    return {
      kind,
      ...(p.note !== undefined ? { note: (p.note as string | null) ?? null } : {}),
      ...(p.contacts !== undefined
        ? { contacts: p.contacts as { name: string; relation: string; phone: string }[] }
        : {}),
      ...(p.medicinesOverride !== undefined ? { medicines: (p.medicinesOverride as string[] | null) ?? null } : {}),
    }
  }
  return {
    kind: 'pharmacy_entry',
    date: String(p.recordDate),
    medicines: (p.medicines as { name: string }[]).map((m) => m.name),
  }
}

export async function actionDto(actor: Actor, row: Row): Promise<ChatActionDto> {
  const [m] = await db().select({ name: members.displayName }).from(members).where(eq(members.id, row.memberId))
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    memberId: row.memberId,
    memberName: m?.name ?? '',
    preview: await previewOf(actor, row.kind, row.payload),
    result: (row.result as ChatActionDto['result']) ?? null,
  }
}

/** Validate a proposal, check the user may make this change, and keep it pending for them to confirm. */
export async function proposeAction(
  actor: Actor,
  threadId: string,
  name: ActionToolName,
  raw: Record<string, unknown>,
): Promise<ChatActionDto> {
  const def = ACTION_TOOLS[name]
  const parsed = (def.args as z.ZodType).safeParse(raw ?? {})
  if (!parsed.success)
    throw new Error(`invalid arguments: ${parsed.error.issues.map((i) => i.path.join('.')).join(', ')}`)
  const a = parsed.data as Record<string, unknown> & { member_id: string }
  const member = await familyMember(actor, a.member_id)
  if (!canManageRecordsOf(actor, member)) throw new Error('this user cannot make changes for that member')

  let payload: Record<string, unknown>
  if (name === 'propose_reminder') {
    const s = a.schedule as z.output<typeof Schedule>
    payload = {
      title: a.title,
      body: a.body ?? null,
      schedule: s.type === 'repeat' ? { ...s, end: s.end ?? null } : s,
    }
  } else if (name === 'propose_share_link') {
    const ids = [...new Set(a.record_ids as string[])]
    const own = await db()
      .select({ id: records.id })
      .from(records)
      .where(and(visibleRecordsWhere(actor), eq(records.memberId, member.id), inArray(records.id, ids)))
    if (own.length !== ids.length) throw new Error('some records were not found for this member')
    payload = { recordIds: ids, expiresIn: a.expires_in, includeSummary: a.include_summary }
  } else if (name === 'propose_emergency_update') {
    // the full contact rules (phone formats) apply here; the tool schema stays plain JSON
    const contacts = a.contacts === undefined ? undefined : z.array(emergencyContactSchema).max(3).safeParse(a.contacts)
    if (contacts && !contacts.success) throw new Error('a contact phone number is not valid')
    payload = {
      ...(a.note !== undefined ? { note: a.note } : {}),
      ...(contacts?.success ? { contacts: contacts.data } : {}),
      ...(a.medicines !== undefined ? { medicinesOverride: a.medicines } : {}),
    }
    if (!Object.keys(payload).length) throw new Error('nothing to change')
  } else {
    payload = { recordDate: a.date, medicines: (a.medicines as string[]).map((n) => ({ name: n })) }
  }

  const [row] = await db()
    .insert(chatActions)
    .values({
      threadId,
      userId: actor.userId,
      familyId: actor.familyId,
      memberId: member.id,
      kind: def.kind,
      payload,
      createdAt: clock.now(),
    })
    .returning()
  if (!row) throw new Error('action insert failed')
  return actionDto(actor, row)
}

async function ownAction(actor: Actor, id: string): Promise<Row> {
  const [row] = await db()
    .select()
    .from(chatActions)
    .where(and(eq(chatActions.id, id), eq(chatActions.userId, actor.userId), eq(chatActions.familyId, actor.familyId)))
  if (!row) throw notFound()
  return row
}

/** Carry out a prepared action with the same checks as doing it by hand; a failure leaves it pending. */
export async function confirmAction(actor: Actor, id: string): Promise<ChatActionDto> {
  const row = await ownAction(actor, id)
  if (row.status !== 'pending') throw new AppError(409, 'CONFLICT', 'Already decided')
  const p = row.payload
  let result: Record<string, unknown> = {}
  if (row.kind === 'reminder') {
    const reminderId = await customReminder(actor, {
      memberId: row.memberId,
      kind: 'custom',
      title: String(p.title),
      body: (p.body as string | null) ?? null,
      schedule: p.schedule as Parameters<typeof customReminder>[1]['schedule'],
    })
    result = { reminderId }
  } else if (row.kind === 'share_link') {
    const created = await createShare(actor, {
      memberId: row.memberId,
      recordIds: p.recordIds as string[],
      includeSummary: Boolean(p.includeSummary),
      expiresIn: p.expiresIn as '1h' | '24h' | '7d',
    })
    result = { url: created.url }
  } else if (row.kind === 'emergency_update') {
    await updateCard(actor, row.memberId, p as Parameters<typeof updateCard>[2])
  } else {
    const recordId = await createPharmacyEntry(actor, {
      memberId: row.memberId,
      recordDate: String(p.recordDate),
      medicines: p.medicines as { name: string }[],
      reasons: [],
      reasonText: null,
    })
    result = { recordId }
  }
  const [done] = await db()
    .update(chatActions)
    .set({ status: 'confirmed', result, decidedAt: clock.now() })
    .where(eq(chatActions.id, row.id))
    .returning()
  return actionDto(actor, done ?? row)
}

export async function cancelAction(actor: Actor, id: string): Promise<ChatActionDto> {
  const row = await ownAction(actor, id)
  if (row.status !== 'pending') throw new AppError(409, 'CONFLICT', 'Already decided')
  const [done] = await db()
    .update(chatActions)
    .set({ status: 'cancelled', decidedAt: clock.now() })
    .where(eq(chatActions.id, row.id))
    .returning()
  return actionDto(actor, done ?? row)
}

/** Prepared actions of a thread's messages, keyed by message id (for the thread view). */
export async function actionsByMessage(actor: Actor, threadId: string): Promise<Map<string, ChatActionDto[]>> {
  const rows = await db().select().from(chatActions).where(eq(chatActions.threadId, threadId))
  const out = new Map<string, ChatActionDto[]>()
  for (const r of rows) {
    if (!r.messageId) continue
    const list = out.get(r.messageId) ?? []
    list.push(await actionDto(actor, r))
    out.set(r.messageId, list)
  }
  return out
}

export async function attachActions(threadId: string, messageId: string, ids: string[]): Promise<void> {
  if (!ids.length) return
  await db()
    .update(chatActions)
    .set({ messageId })
    .where(and(eq(chatActions.threadId, threadId), inArray(chatActions.id, ids)))
}
