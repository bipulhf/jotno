import { billItems, bills, followUps, labResults, prescriptionItems, records } from '@jotno/db/schema/records'
import { labTests } from '@jotno/db/schema/reference'
import { addDays } from '@jotno/shared/dates'
import { parseDosePattern } from '@jotno/shared/rx/dose'
import type { RecordDetailsInput } from '@jotno/shared/schemas/records'
import { eq } from 'drizzle-orm'
import type { z } from 'zod'
import type { Tx } from '../db'
import { upsertDoctor, upsertFacility } from './directory'
import { findOrAddDrug } from './drug-learn'
import { normalizeLabResult } from './lab-normalize'

export type Details = z.output<typeof RecordDetailsInput>
type RecordRow = typeof records.$inferSelect

const num = (v: number | null | undefined) => (v === null || v === undefined ? null : String(v))

/** Dominant bill category by amount. */
export function dominantCategory(
  items: { amount: number; category: string }[],
): 'consultation' | 'tests' | 'medicine' | 'hospital' | 'other' {
  const sums = new Map<string, number>()
  for (const i of items) sums.set(i.category, (sums.get(i.category) ?? 0) + i.amount)
  let best: string = 'other'
  let max = -1
  for (const [k, v] of sums) if (v > max) [best, max] = [k, v]
  return best as 'consultation' | 'tests' | 'medicine' | 'hospital' | 'other'
}

/**
 * Replace a record's structured rows (medicines, tests, bill, follow-up, doctor/facility) from the edited details.
 * Used by manual entry, edit, and (phase 3) confirm.
 */
export async function writeDetails(tx: Tx, rec: RecordRow, d: Details): Promise<void> {
  const date = rec.recordDate ?? new Date().toISOString().slice(0, 10)
  const denorm = { familyId: rec.familyId, memberId: rec.memberId, visibility: rec.visibility }
  const doctorId = d.doctorName
    ? await upsertDoctor(tx, rec.familyId, { name: d.doctorName, specialty: d.doctorSpecialty ?? null })
    : null
  const facilityId = d.facilityName ? await upsertFacility(tx, rec.familyId, { name: d.facilityName }) : null

  await tx.delete(prescriptionItems).where(eq(prescriptionItems.recordId, rec.id))
  if (d.medicines.length) {
    // a medicine that is in no list yet is added, so the next prescription with it matches
    const drugIds: (string | null)[] = []
    for (const m of d.medicines) drugIds.push(m.drugId ?? (await findOrAddDrug(tx, m)))
    await tx.insert(prescriptionItems).values(
      d.medicines.map((m, i) => {
        const dose = parseDosePattern(m.dosePattern ?? m.rawText)
        const days = m.isContinuing ? null : (m.durationDays ?? null)
        return {
          recordId: rec.id,
          ...denorm,
          drugId: drugIds[i] ?? null,
          rawText: m.rawText,
          brand: m.brand ?? null,
          generic: m.generic ?? null,
          strength: m.strength ?? null,
          form: m.form ?? null,
          dosePattern: dose?.normalized ?? m.dosePattern ?? null,
          slots: dose?.slots ?? [],
          timing: m.timing,
          durationDays: days,
          isContinuing: m.isContinuing,
          instructions: m.instructions ?? null,
          startDate: date,
          endDate: days ? addDays(date, days - 1) : null,
          position: i,
        }
      }),
    )
  }

  await tx.delete(labResults).where(eq(labResults.recordId, rec.id))
  if (d.tests.length) {
    const catalog = await tx.select().from(labTests)
    await tx.insert(labResults).values(
      d.tests.map((t, i) => {
        const n = normalizeLabResult(t, catalog)
        return {
          recordId: rec.id,
          ...denorm,
          testId: n.testId,
          rawName: t.rawName,
          panel: t.panel ?? null,
          valueNum: num(n.valueNum),
          valueText: t.valueText,
          unitRaw: t.unit ?? null,
          valueCanonical: num(n.valueCanonical),
          unitCanonical: n.unitCanonical,
          // the range as printed on the report, in the same unit as `valueNum` / `unitRaw`
          refLow: num(t.refLow ?? null),
          refHigh: num(t.refHigh ?? null),
          refText: t.refText ?? null,
          flag: n.flag,
          measuredOn: date,
          imagingFindings: t.imagingFindings ?? null,
          position: i,
        }
      }),
    )
  }

  await tx.delete(billItems).where(eq(billItems.recordId, rec.id))
  await tx.delete(bills).where(eq(bills.recordId, rec.id))
  if (d.bill) {
    const items = d.bill.items
    const total = d.bill.total ?? items.reduce((a, i) => a + i.amount, 0)
    await tx.insert(bills).values({
      recordId: rec.id,
      ...denorm,
      vendor: d.bill.vendor ?? d.facilityName ?? null,
      totalAmount: String(total),
      category: items.length ? dominantCategory(items) : 'other',
      claimStatus: d.bill.claimStatus,
      reimbursedAmount: num(d.bill.reimbursedAmount),
      billDate: date,
    })
    if (items.length) {
      await tx.insert(billItems).values(
        items.map((it, i) => ({
          recordId: rec.id,
          description: it.description,
          category: it.category,
          amount: String(it.amount),
          position: i,
        })),
      )
    }
  }

  await tx.delete(followUps).where(eq(followUps.recordId, rec.id))
  const due = d.followUpDate ?? (d.followUpDays ? addDays(date, d.followUpDays) : null)
  if (due)
    await tx.insert(followUps).values({
      recordId: rec.id,
      memberId: rec.memberId,
      familyId: rec.familyId,
      dueDate: due,
      note: d.followUpText ?? null,
    })

  await tx
    .update(records)
    .set({
      doctorId,
      facilityId,
      details: {
        complaints: d.complaints,
        diagnoses: d.diagnoses,
        advisedTests: d.advisedTests,
        followUpText: d.followUpText ?? null,
        summary: d.summary ?? null,
      },
    })
    .where(eq(records.id, rec.id))
}
