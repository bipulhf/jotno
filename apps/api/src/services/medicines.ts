import { doctors, prescriptionItems, records } from '@jotno/db/schema/records'
import { clock } from '@jotno/shared/clock'
import { addDays, toLocalDate } from '@jotno/shared/dates'
import type { MedicationDto, MedicinesDto } from '@jotno/shared/types/health'
import { and, desc, eq, type SQL } from 'drizzle-orm'
import type { Actor } from '../authz/actor'
import { canManageRecordsOf, visibleRecordsWhere } from '../authz/records'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { familyMember } from './labs'
import { recordChanged } from './record-events'
import { deactivateForItem } from './reminders'

const PHARMACY_CURRENT_DAYS = 7

/** Is this medicine still being taken today? (01 §7.1) */
export function isCurrent(
  m: { recordType: string; startDate: string; endDate: string | null; isContinuing: boolean; stoppedOn: string | null },
  today: string,
): boolean {
  if (m.stoppedOn && m.stoppedOn <= today) return false
  if (m.recordType === 'pharmacy_entry') return m.startDate >= addDays(today, -PHARMACY_CURRENT_DAYS)
  if (m.startDate > today) return false
  if (m.isContinuing) return true
  return m.endDate !== null && m.endDate >= today
}

/** Medicines tab: current and past (grouped by generic), newest first. */
export async function memberMedicines(actor: Actor, memberId: string): Promise<MedicinesDto> {
  const member = await familyMember(actor, memberId)
  const canEdit = canManageRecordsOf(actor, member)
  const today = toLocalDate(clock.now())
  const rows = await db()
    .select({ p: prescriptionItems, recordType: records.type, doctorName: doctors.name })
    .from(prescriptionItems)
    .innerJoin(records, eq(records.id, prescriptionItems.recordId))
    .leftJoin(doctors, eq(doctors.id, records.doctorId))
    .where(and(visibleRecordsWhere(actor), eq(records.memberId, memberId)) as SQL)
    .orderBy(desc(prescriptionItems.startDate), prescriptionItems.position)
  const items: MedicationDto[] = rows.map(({ p, recordType, doctorName }) => ({
    id: p.id,
    recordId: p.recordId,
    recordType,
    name: p.brand ? `${p.brand}${p.strength ? ` ${p.strength}` : ''}` : p.rawText,
    rawText: p.rawText,
    generic: p.generic,
    strength: p.strength,
    dosePattern: p.dosePattern,
    timing: p.timing,
    startDate: p.startDate,
    endDate: p.endDate,
    isContinuing: p.isContinuing,
    stoppedOn: p.stoppedOn,
    doctorName,
    canEdit,
  }))
  const current = items.filter((m) => isCurrent(m, today))
  const groups = new Map<string, MedicationDto[]>()
  for (const m of items.filter((x) => !isCurrent(x, today))) {
    const g = (m.generic ?? m.name).trim()
    groups.set(g, [...(groups.get(g) ?? []), m])
  }
  return { current, past: [...groups.entries()].map(([generic, list]) => ({ generic, items: list })) }
}

/** "Mark as stopped" (01 §7.1): ends the course today. */
export async function stopMedicine(actor: Actor, itemId: string): Promise<void> {
  const [row] = await db()
    .select({ p: prescriptionItems, memberId: records.memberId })
    .from(prescriptionItems)
    .innerJoin(records, eq(records.id, prescriptionItems.recordId))
    .where(and(eq(prescriptionItems.id, itemId), visibleRecordsWhere(actor)) as SQL)
  if (!row) throw notFound()
  const member = await familyMember(actor, row.memberId)
  if (!canManageRecordsOf(actor, member)) throw new AppError(403, 'FORBIDDEN', 'Cannot edit this member')
  const today = toLocalDate(clock.now())
  await db()
    .update(prescriptionItems)
    .set({ stoppedOn: today, endDate: row.p.endDate && row.p.endDate < today ? row.p.endDate : today })
    .where(eq(prescriptionItems.id, itemId))
  await deactivateForItem(itemId)
  await recordChanged(row.p.recordId)
}
