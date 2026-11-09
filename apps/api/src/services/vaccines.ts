import { members } from '@jotno/db/schema/identity'
import { records, vaccinations } from '@jotno/db/schema/records'
import { vaccineScheduleItems } from '@jotno/db/schema/reference'
import { clock } from '@jotno/shared/clock'
import { addDays, toLocalDate } from '@jotno/shared/dates'
import type { VaccineDoseStatus, VaccinesDto } from '@jotno/shared/types/health'
import { and, asc, eq, isNull, or, type SQL } from 'drizzle-orm'
import type { Actor } from '../authz/actor'
import { canManageRecordsOf, visibleRecordsWhere } from '../authz/records'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { familyMember } from './labs'
import { createVaccinationRecord } from './records'

const UNDER_FIVE_DAYS = 5 * 365 + 1
/** Days after the due date before a missed dose counts as overdue. */
const OVERDUE_GRACE = 28
/** A dose is "due" from two weeks before its date. */
const DUE_WINDOW = 14

export function doseStatus(dueDate: string, given: boolean, today: string): VaccineDoseStatus {
  if (given) return 'done'
  if (dueDate < addDays(today, -OVERDUE_GRACE)) return 'overdue'
  if (dueDate <= addDays(today, DUE_WINDOW)) return 'due'
  return 'upcoming'
}

const canTrack = (dob: string | null, today: string) => dob !== null && dob > addDays(today, -UNDER_FIVE_DAYS)

/** Vaccines tab (01 §7.4): EPI schedule from DOB for under-fives, plus any other recorded vaccines. */
export async function memberVaccines(actor: Actor, memberId: string): Promise<VaccinesDto> {
  const m = await familyMember(actor, memberId)
  const today = toLocalDate(clock.now())
  const given = await db()
    .select({ v: vaccinations })
    .from(vaccinations)
    .leftJoin(records, eq(records.id, vaccinations.recordId))
    .where(
      and(
        eq(vaccinations.memberId, memberId),
        eq(vaccinations.familyId, actor.familyId),
        or(isNull(vaccinations.recordId), visibleRecordsWhere(actor)),
      ) as SQL,
    )
    .orderBy(asc(vaccinations.givenOn))
  const tracking = m.epiTracking && m.dob !== null
  const items = tracking
    ? await db()
        .select()
        .from(vaccineScheduleItems)
        .where(eq(vaccineScheduleItems.program, 'BD_EPI'))
        .orderBy(asc(vaccineScheduleItems.dueAgeDays), asc(vaccineScheduleItems.vaccineCode))
    : []
  const used = new Set<string>()
  const schedule = items.map((it) => {
    const g = given.find(
      ({ v }) =>
        !used.has(v.id) &&
        (v.scheduleItemId === it.id || (v.vaccineCode === it.vaccineCode && v.doseNumber === it.doseNumber)),
    )?.v
    if (g) used.add(g.id)
    const dueDate = addDays(m.dob as string, it.dueAgeDays)
    return {
      scheduleItemId: it.id,
      vaccineCode: it.vaccineCode,
      doseNumber: it.doseNumber,
      label: { en: it.labelEn, bn: it.labelBn },
      dueDate,
      status: doseStatus(dueDate, Boolean(g), today),
      given: g ? { date: g.givenOn, place: g.place, recordId: g.recordId } : null,
    }
  })
  // a later dose can't be "due" while an earlier dose of the same vaccine is still missing
  for (const d of schedule) {
    const earlierMissing = schedule.some(
      (e) => e.vaccineCode === d.vaccineCode && e.doseNumber < d.doseNumber && !e.given,
    )
    if (!d.given && earlierMissing) d.status = 'waiting'
  }
  return {
    canTrack: canTrack(m.dob, today),
    tracking,
    schedule,
    other: given
      .filter(({ v }) => !used.has(v.id))
      .map(({ v }) => ({
        id: v.id,
        name: v.vaccineName,
        doseNumber: v.doseNumber,
        givenOn: v.givenOn,
        place: v.place,
        nextDueOn: v.nextDueOn,
        recordId: v.recordId,
      })),
  }
}

export async function setEpiTracking(actor: Actor, memberId: string, on: boolean): Promise<VaccinesDto> {
  const m = await familyMember(actor, memberId)
  if (!canManageRecordsOf(actor, m)) throw new AppError(403, 'FORBIDDEN', 'Cannot edit this member')
  if (on && !canTrack(m.dob, toLocalDate(clock.now())))
    throw new AppError(400, 'VALIDATION_FAILED', 'EPI tracking needs a date of birth under 5 years', { field: 'dob' })
  await db().update(members).set({ epiTracking: on, updatedAt: clock.now() }).where(eq(members.id, memberId))
  return memberVaccines(actor, memberId)
}

/** Mark a scheduled dose as given → a vaccination record (01 §7.4). */
export async function markDoseGiven(
  actor: Actor,
  memberId: string,
  input: { scheduleItemId: string; givenOn: string; place?: string | null | undefined },
): Promise<{ recordId: string }> {
  const m = await familyMember(actor, memberId)
  if (!canManageRecordsOf(actor, m)) throw new AppError(403, 'FORBIDDEN', 'Cannot edit this member')
  const [it] = await db().select().from(vaccineScheduleItems).where(eq(vaccineScheduleItems.id, input.scheduleItemId))
  if (!it) throw notFound()
  const recordId = await createVaccinationRecord(actor, {
    memberId,
    vaccineName: actor.locale === 'bn' ? it.labelBn : it.labelEn,
    vaccineCode: it.vaccineCode,
    doseNumber: it.doseNumber,
    givenOn: input.givenOn,
    place: input.place ?? null,
    scheduleItemId: it.id,
    nextDueOn: null,
  } as never)
  return { recordId }
}
