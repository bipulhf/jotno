import { members } from '@jotno/db/schema/identity'
import { followUps, records } from '@jotno/db/schema/records'
import { clock } from '@jotno/shared/clock'
import { addDays, toLocalDate } from '@jotno/shared/dates'
import type { ComingUpDto } from '@jotno/shared/types/health'
import { and, asc, eq, gte, lte, type SQL } from 'drizzle-orm'
import type { Actor } from '../authz/actor'
import { visibleRecordsWhere } from '../authz/records'
import { db } from '../db'
import { memberVaccines } from './vaccines'

const WINDOW = 14

/** Home "Coming up" (02 §6.2): follow-ups and vaccine doses in the next 14 days (and overdue doses). */
export async function comingUp(actor: Actor, memberId?: string): Promise<ComingUpDto> {
  const today = toLocalDate(clock.now())
  const until = addDays(today, WINDOW)
  const conds: SQL[] = [visibleRecordsWhere(actor), gte(followUps.dueDate, today), lte(followUps.dueDate, until)]
  if (memberId) conds.push(eq(records.memberId, memberId))
  const fu = await db()
    .select({ f: followUps, memberId: records.memberId })
    .from(followUps)
    .innerJoin(records, eq(records.id, followUps.recordId))
    .where(and(...conds))
    .orderBy(asc(followUps.dueDate))
  const tracked = await db()
    .select({ id: members.id })
    .from(members)
    .where(
      and(
        eq(members.familyId, actor.familyId),
        eq(members.epiTracking, true),
        ...(memberId ? [eq(members.id, memberId)] : []),
      ),
    )
  const items: ComingUpDto['items'] = fu.map(({ f, memberId: m }) => ({
    kind: 'follow_up' as const,
    date: f.dueDate,
    memberId: m,
    text: f.note,
    recordId: f.recordId,
  }))
  for (const m of tracked) {
    const v = await memberVaccines(actor, m.id)
    for (const d of v.schedule)
      if (d.status === 'overdue' || (d.status === 'due' && d.dueDate <= until))
        items.push({ kind: 'vaccine', date: d.dueDate, memberId: m.id, label: d.label, status: d.status })
  }
  items.sort((a, b) => a.date.localeCompare(b.date))
  return { items: items.slice(0, 10) }
}
