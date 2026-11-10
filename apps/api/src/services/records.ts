import { families } from '@jotno/db/schema/identity'
import {
  bills,
  episodes,
  followUps,
  labResults,
  prescriptionItems,
  recordFiles,
  records,
  vaccinations,
} from '@jotno/db/schema/records'
import { drugs } from '@jotno/db/schema/reference'
import { clock } from '@jotno/shared/clock'
import {
  autoTitle,
  type ManualRecordInput,
  type PharmacyEntryInput,
  type RecordPatchInput,
  type VaccinationInput,
} from '@jotno/shared/schemas/records'
import { and, eq, inArray, sql } from 'drizzle-orm'
import type { z } from 'zod'
import type { Actor } from '../authz/actor'
import { canSetPrivate, editableRecord, memberForRecords } from '../authz/records'
import { db, type Tx } from '../db'
import { AppError, notFound } from '../http/errors'
import { enqueue } from '../jobs/queue'
import { findOrAddDrug } from './drug-learn'
import { writeDetails } from './record-details'
import { recordChanged } from './record-events'

type Manual = z.output<typeof ManualRecordInput>
type Pharmacy = z.output<typeof PharmacyEntryInput>
type Vaccination = z.output<typeof VaccinationInput>
type Patch = z.output<typeof RecordPatchInput>

export const PHARMACY_REASON_EN: Record<string, string> = {
  fever: 'Fever',
  cough: 'Cough',
  cold: 'Cold',
  headache: 'Headache',
  stomach: 'Stomach upset',
  pain: 'Pain',
  allergy: 'Allergy',
  other: 'Other',
}

export async function createManualRecord(actor: Actor, input: Manual): Promise<string> {
  const member = await memberForRecords(actor, input.memberId)
  const d = input.details
  const title =
    input.title?.trim() ||
    autoTitle(
      input.type === 'bill'
        ? [d.bill?.vendor ?? d.facilityName]
        : input.type === 'test_report'
          ? [
              d.tests
                .map((t) => t.rawName)
                .slice(0, 3)
                .join(', '),
              d.facilityName,
            ]
          : [d.doctorName, d.doctorSpecialty ?? d.facilityName],
    )
  const now = clock.now()
  const id = await db().transaction(async (tx) => {
    const [rec] = await tx
      .insert(records)
      .values({
        familyId: actor.familyId,
        memberId: member.id,
        type: input.type,
        status: 'confirmed',
        source: 'manual',
        title,
        recordDate: input.recordDate,
        notes: input.notes ?? null,
        createdByUserId: actor.userId,
        confirmedAt: now,
        confirmedByUserId: actor.userId,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
    if (!rec) throw new Error('insert failed')
    await writeDetails(tx, rec, d)
    return rec.id
  })
  await recordChanged(id)
  return id
}

export async function createPharmacyEntry(actor: Actor, input: Pharmacy): Promise<string> {
  const member = await memberForRecords(actor, input.memberId)
  const drugIds = input.medicines.map((m) => m.drugId).filter((x): x is string => Boolean(x))
  const drugRows = drugIds.length ? await db().select().from(drugs).where(inArray(drugs.id, drugIds)) : []
  const reason =
    [...input.reasons.filter((r) => r !== 'other').map((r) => PHARMACY_REASON_EN[r]), input.reasonText?.trim()]
      .filter(Boolean)
      .join(', ') || null
  const now = clock.now()
  const id = await db().transaction(async (tx) => {
    const [rec] = await tx
      .insert(records)
      .values({
        familyId: actor.familyId,
        memberId: member.id,
        type: 'pharmacy_entry',
        status: 'confirmed',
        source: 'manual',
        title: autoTitle([input.medicines.map((m) => m.name).join(', ')]),
        recordDate: input.recordDate,
        reason,
        details: { reasons: input.reasons },
        createdByUserId: actor.userId,
        confirmedAt: now,
        confirmedByUserId: actor.userId,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
    if (!rec) throw new Error('insert failed')
    // a medicine that is in no list yet is added, so it can be found next time
    const learned: (string | null)[] = []
    for (const m of input.medicines)
      learned.push(drugRows.some((dr) => dr.id === m.drugId) ? null : await findOrAddDrug(tx, { rawText: m.name }))
    await tx.insert(prescriptionItems).values(
      input.medicines.map((m, i) => {
        const drug = drugRows.find((dr) => dr.id === m.drugId)
        return {
          recordId: rec.id,
          familyId: rec.familyId,
          memberId: rec.memberId,
          visibility: rec.visibility,
          drugId: drug?.id ?? learned[i] ?? null,
          rawText: m.name,
          brand: drug?.brandName ?? m.name,
          generic: drug?.genericName ?? null,
          strength: drug?.strength ?? null,
          form: drug?.form ?? null,
          startDate: input.recordDate,
          position: i,
        }
      }),
    )
    return rec.id
  })
  await recordChanged(id)
  return id
}

export async function createVaccinationRecord(actor: Actor, input: Vaccination, tx?: Tx): Promise<string> {
  const member = await memberForRecords(actor, input.memberId)
  const now = clock.now()
  const run = async (t: Tx) => {
    const [rec] = await t
      .insert(records)
      .values({
        familyId: actor.familyId,
        memberId: member.id,
        type: 'vaccination',
        status: 'confirmed',
        source: 'manual',
        title: autoTitle([input.vaccineName, input.doseNumber > 1 ? `#${input.doseNumber}` : null]),
        recordDate: input.givenOn,
        createdByUserId: actor.userId,
        confirmedAt: now,
        confirmedByUserId: actor.userId,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: records.id })
    if (!rec) throw new Error('insert failed')
    await t.insert(vaccinations).values({
      memberId: member.id,
      familyId: actor.familyId,
      vaccineCode: input.vaccineCode ?? input.vaccineName.toUpperCase().replace(/\W+/g, '_').slice(0, 40),
      vaccineName: input.vaccineName,
      doseNumber: input.doseNumber,
      givenOn: input.givenOn,
      place: input.place ?? null,
      recordId: rec.id,
      scheduleItemId: input.scheduleItemId ?? null,
      nextDueOn: input.nextDueOn ?? null,
    })
    return rec.id
  }
  const id = tx ? await run(tx) : await db().transaction(run)
  await recordChanged(id)
  return id
}

/** Keep denormalised member/visibility columns in sync (04 "(denorm)"). */
async function syncDenorm(tx: Tx, recordId: string, patch: { memberId?: string; visibility?: 'family' | 'private' }) {
  if (!patch.memberId && !patch.visibility) return
  for (const t of [prescriptionItems, labResults, bills]) {
    await tx
      .update(t)
      .set(patch as never)
      .where(eq(t.recordId, recordId))
  }
  if (patch.memberId) {
    await tx.update(followUps).set({ memberId: patch.memberId }).where(eq(followUps.recordId, recordId))
    await tx.update(vaccinations).set({ memberId: patch.memberId }).where(eq(vaccinations.recordId, recordId))
  }
}

export async function patchRecord(actor: Actor, id: string, p: Patch): Promise<void> {
  const rec = await editableRecord(actor, id)
  const set: Partial<typeof records.$inferInsert> = { updatedAt: clock.now() }
  const denorm: { memberId?: string; visibility?: 'family' | 'private' } = {}
  if (p.title !== undefined) set.title = p.title
  if (p.type !== undefined && rec.type !== 'pharmacy_entry' && rec.type !== 'vaccination') set.type = p.type
  if (p.recordDate !== undefined) set.recordDate = p.recordDate
  if (p.notes !== undefined) set.notes = p.notes
  if (p.memberId !== undefined && p.memberId !== rec.memberId) {
    await memberForRecords(actor, p.memberId)
    set.memberId = denorm.memberId = p.memberId
    set.episodeId = null
    if (rec.visibility === 'private' && p.memberId !== actor.memberId) set.visibility = denorm.visibility = 'family'
  }
  if (p.visibility !== undefined && p.visibility !== rec.visibility) {
    if (!canSetPrivate(actor, { memberId: set.memberId ?? rec.memberId }))
      throw new AppError(403, 'FORBIDDEN', 'Only the record’s own member can change privacy')
    set.visibility = denorm.visibility = p.visibility
  }
  if (p.episodeId !== undefined) {
    if (p.episodeId) {
      const [ep] = await db()
        .select({ memberId: episodes.memberId })
        .from(episodes)
        .where(and(eq(episodes.id, p.episodeId), eq(episodes.familyId, actor.familyId)))
      if (!ep || ep.memberId !== (set.memberId ?? rec.memberId)) throw notFound()
    }
    set.episodeId = p.episodeId
  }
  await db().transaction(async (tx) => {
    const [updated] = await tx.update(records).set(set).where(eq(records.id, id)).returning()
    await syncDenorm(tx, id, denorm)
    if (p.details && updated) await writeDetails(tx, updated, p.details)
    if (p.claimStatus !== undefined || p.reimbursedAmount !== undefined) {
      await tx
        .update(bills)
        .set({
          ...(p.claimStatus !== undefined ? { claimStatus: p.claimStatus } : {}),
          ...(p.reimbursedAmount !== undefined
            ? { reimbursedAmount: p.reimbursedAmount === null ? null : String(p.reimbursedAmount) }
            : {}),
        })
        .where(eq(bills.recordId, id))
    }
  })
  await recordChanged(id)
}

/** Permanent delete (no trash): rows cascade, objects removed by a job after commit, storage decremented. */
export async function deleteRecord(actor: Actor, id: string, opts: { includeDrafts?: boolean } = {}): Promise<void> {
  const rec = await editableRecord(actor, id, opts)
  const files = await db().select().from(recordFiles).where(eq(recordFiles.recordId, id))
  const keys = [
    ...new Set(files.flatMap((f) => [f.originalKey, f.previewKey, f.thumbKey]).filter((k): k is string => Boolean(k))),
  ]
  await db().transaction(async (tx) => {
    await tx.delete(records).where(eq(records.id, id))
    await tx
      .update(families)
      .set({ storageBytes: sql`greatest(0, ${families.storageBytes} - ${rec.fileBytes})` })
      .where(eq(families.id, rec.familyId))
    if (keys.length) await enqueue('delete_objects', { keys }, { tx, priority: 8 })
  })
  await recordChanged(id, 'deleted')
}
