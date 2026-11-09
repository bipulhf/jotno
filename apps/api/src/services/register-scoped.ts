import { chatThreads } from '@jotno/db/schema/chat'
import { families } from '@jotno/db/schema/identity'
import {
  bills,
  doctors,
  episodes,
  facilities,
  followUps,
  labResults,
  prescriptionItems,
  records,
  vaccinations,
} from '@jotno/db/schema/records'
import { reminderRecipients, reminders } from '@jotno/db/schema/reminders'
import { searchChunks } from '@jotno/db/schema/search'
import { shares } from '@jotno/db/schema/sharing'
import { clock } from '@jotno/shared/clock'
import { and, eq, inArray, isNull, or, type SQL, sql } from 'drizzle-orm'
import type { Tx } from '../db'
import { registerMemberScopedTable, registerMoveHook } from './member-move'

/** Every table whose rows belong to a member and carry `family_id` (moved with the member). */
let done = false
export function registerRecordTables(): void {
  if (done) return
  done = true
  registerMemberScopedTable({ table: records, familyCol: records.familyId, memberCol: records.memberId })
  registerMemberScopedTable({ table: episodes, familyCol: episodes.familyId, memberCol: episodes.memberId })
  registerMemberScopedTable({
    table: prescriptionItems,
    familyCol: prescriptionItems.familyId,
    memberCol: prescriptionItems.memberId,
  })
  registerMemberScopedTable({ table: labResults, familyCol: labResults.familyId, memberCol: labResults.memberId })
  registerMemberScopedTable({ table: bills, familyCol: bills.familyId, memberCol: bills.memberId })
  registerMemberScopedTable({ table: followUps, familyCol: followUps.familyId, memberCol: followUps.memberId })
  registerMemberScopedTable({ table: vaccinations, familyCol: vaccinations.familyId, memberCol: vaccinations.memberId })
  registerMemberScopedTable({ table: searchChunks, familyCol: searchChunks.familyId, memberCol: searchChunks.memberId })
  registerMemberScopedTable({ table: reminders, familyCol: reminders.familyId, memberCol: reminders.memberId })
  registerMoveHook(async (tx, move) => {
    // reminders travel with the member; only the member's own login keeps receiving them (04)
    const moved = await tx.select({ id: reminders.id }).from(reminders).where(eq(reminders.memberId, move.memberId))
    if (moved.length) {
      const ids = moved.map((r) => r.id)
      await tx.delete(reminderRecipients).where(inArray(reminderRecipients.reminderId, ids))
      if (move.userId)
        await tx
          .insert(reminderRecipients)
          .values(ids.map((reminderId) => ({ reminderId, userId: move.userId as string })))
      else await tx.update(reminders).set({ active: false }).where(inArray(reminders.id, ids))
    }
    // chat history belongs to the person: their threads follow them
    if (move.userId)
      await tx
        .update(chatThreads)
        .set({ familyId: move.toFamilyId })
        .where(and(eq(chatThreads.userId, move.userId), eq(chatThreads.familyId, move.fromFamilyId)))
    // shares made by the person who leaves, and shares of the moved member, stop working (04)
    const revoke = [eq(shares.memberId, move.memberId)]
    if (move.userId)
      revoke.push(and(eq(shares.createdByUserId, move.userId), eq(shares.familyId, move.fromFamilyId)) as SQL)
    await tx
      .update(shares)
      .set({ revokedAt: clock.now() })
      .where(and(isNull(shares.revokedAt), or(...revoke)))
    await copyDirectory(tx, move)
    await recomputeStorage(tx, [move.fromFamilyId, move.toFamilyId])
  })
}

/** Doctors/facilities are family-scoped: copy the ones the moved records use and re-point. */
async function copyDirectory(tx: Tx, move: { memberId: string; fromFamilyId: string; toFamilyId: string }) {
  const moved = await tx
    .select({ id: records.id, doctorId: records.doctorId, facilityId: records.facilityId })
    .from(records)
    .where(and(eq(records.memberId, move.memberId), eq(records.familyId, move.toFamilyId)))
  const docIds = [...new Set(moved.map((r) => r.doctorId).filter((x): x is string => x !== null))]
  for (const d of docIds.length ? await tx.select().from(doctors).where(inArray(doctors.id, docIds)) : []) {
    if (d.familyId === move.toFamilyId) continue
    const [existing] = await tx
      .select({ id: doctors.id })
      .from(doctors)
      .where(and(eq(doctors.familyId, move.toFamilyId), eq(doctors.nameNormalized, d.nameNormalized)))
    const targetId =
      existing?.id ??
      (
        await tx
          .insert(doctors)
          .values({
            familyId: move.toFamilyId,
            name: d.name,
            nameNormalized: d.nameNormalized,
            qualifications: d.qualifications,
            specialty: d.specialty,
            chamber: d.chamber,
            phone: d.phone,
          })
          .returning({ id: doctors.id })
      )[0]?.id
    await tx
      .update(records)
      .set({ doctorId: targetId ?? null })
      .where(and(eq(records.memberId, move.memberId), eq(records.doctorId, d.id)))
  }
  const facIds = [...new Set(moved.map((r) => r.facilityId).filter((x): x is string => x !== null))]
  for (const f of facIds.length ? await tx.select().from(facilities).where(inArray(facilities.id, facIds)) : []) {
    if (f.familyId === move.toFamilyId) continue
    const [existing] = await tx
      .select({ id: facilities.id })
      .from(facilities)
      .where(and(eq(facilities.familyId, move.toFamilyId), eq(facilities.nameNormalized, f.nameNormalized)))
    const targetId =
      existing?.id ??
      (
        await tx
          .insert(facilities)
          .values({
            familyId: move.toFamilyId,
            name: f.name,
            nameNormalized: f.nameNormalized,
            kind: f.kind,
            address: f.address,
          })
          .returning({ id: facilities.id })
      )[0]?.id
    await tx
      .update(records)
      .set({ facilityId: targetId ?? null })
      .where(and(eq(records.memberId, move.memberId), eq(records.facilityId, f.id)))
  }
}

/** Recompute storage for both families after a move. */
export async function recomputeStorage(tx: Tx, familyIds: string[]): Promise<void> {
  for (const id of familyIds) {
    await tx
      .update(families)
      .set({
        storageBytes: sql`(select coalesce(sum(${records.fileBytes}), 0) from ${records} where ${records.familyId} = ${id})`,
      })
      .where(eq(families.id, id))
  }
}
