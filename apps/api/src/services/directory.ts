import { doctors, facilities } from '@jotno/db/schema/records'
import { normalizeName } from '@jotno/shared/text/normalize'
import { and, eq } from 'drizzle-orm'
import type { DbOrTx } from '../db'

type FacilityKind = (typeof facilities.$inferInsert)['kind']

/** Find a doctor in the family directory by normalised name, else create one. */
export async function upsertDoctor(
  tx: DbOrTx,
  familyId: string,
  d: {
    name: string
    specialty?: string | null
    qualifications?: string | null
    chamber?: string | null
    phone?: string | null
  },
): Promise<string> {
  const nameNormalized = normalizeName(d.name)
  const [hit] = await tx
    .select({ id: doctors.id, specialty: doctors.specialty })
    .from(doctors)
    .where(and(eq(doctors.familyId, familyId), eq(doctors.nameNormalized, nameNormalized)))
  if (hit) {
    if (!hit.specialty && d.specialty)
      await tx.update(doctors).set({ specialty: d.specialty }).where(eq(doctors.id, hit.id))
    return hit.id
  }
  const [row] = await tx
    .insert(doctors)
    .values({
      familyId,
      name: d.name.trim(),
      nameNormalized,
      specialty: d.specialty ?? null,
      qualifications: d.qualifications ?? null,
      chamber: d.chamber ?? null,
      phone: d.phone ?? null,
    })
    .returning({ id: doctors.id })
  return row?.id ?? ''
}

export async function upsertFacility(
  tx: DbOrTx,
  familyId: string,
  f: { name: string; kind?: FacilityKind | null; address?: string | null },
): Promise<string> {
  const nameNormalized = normalizeName(f.name)
  const [hit] = await tx
    .select({ id: facilities.id })
    .from(facilities)
    .where(and(eq(facilities.familyId, familyId), eq(facilities.nameNormalized, nameNormalized)))
  if (hit) return hit.id
  const [row] = await tx
    .insert(facilities)
    .values({ familyId, name: f.name.trim(), nameNormalized, kind: f.kind ?? 'other', address: f.address ?? null })
    .returning({ id: facilities.id })
  return row?.id ?? ''
}
