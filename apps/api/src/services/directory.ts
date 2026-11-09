import { members } from '@jotno/db/schema/identity'
import { doctors, facilities, records } from '@jotno/db/schema/records'
import { normalizeName } from '@jotno/shared/text/normalize'
import type { DirectoryEntryDto } from '@jotno/shared/types/health'
import { and, asc, eq, inArray, type SQL, sql } from 'drizzle-orm'
import { type Actor, isFamilyAdmin } from '../authz/actor'
import { visibleRecordsWhere } from '../authz/records'
import { type DbOrTx, db } from '../db'
import { AppError, notFound } from '../http/errors'
import { recordChanged } from './record-events'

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

type Kind = 'doctors' | 'facilities'
const tableOf = (k: Kind) => (k === 'doctors' ? doctors : facilities)
const fkOf = (k: Kind) => (k === 'doctors' ? records.doctorId : records.facilityId)

/** Doctors & hospitals (02 §6.8): visit counts and members come from records the actor may see. */
export async function listDirectory(actor: Actor, kind: Kind): Promise<DirectoryEntryDto[]> {
  const t = tableOf(kind)
  const fk = fkOf(kind)
  const entries = await db().select().from(t).where(eq(t.familyId, actor.familyId)).orderBy(asc(t.name))
  const visits = await db()
    .select({ id: fk, date: records.recordDate, member: members.displayName })
    .from(records)
    .innerJoin(members, eq(members.id, records.memberId))
    .where(and(visibleRecordsWhere(actor), sql`${fk} is not null`) as SQL)
  const by = new Map<string, { n: number; last: string | null; members: Set<string> }>()
  for (const v of visits) {
    const e = by.get(v.id as string) ?? { n: 0, last: null, members: new Set<string>() }
    e.n++
    if (v.date && (!e.last || v.date > e.last)) e.last = v.date
    e.members.add(v.member)
    by.set(v.id as string, e)
  }
  return entries
    .map((e) => ({
      id: e.id,
      name: e.name,
      specialty: 'specialty' in e ? ((e as { specialty: string | null }).specialty ?? null) : null,
      visits: by.get(e.id)?.n ?? 0,
      lastVisit: by.get(e.id)?.last ?? null,
      members: [...(by.get(e.id)?.members ?? [])],
    }))
    .sort((a, b) => (b.lastVisit ?? '').localeCompare(a.lastVisit ?? '') || a.name.localeCompare(b.name))
}

function requireAdmin(actor: Actor) {
  if (!isFamilyAdmin(actor)) throw new AppError(403, 'FORBIDDEN', 'Only family admins can edit the directory')
}

export async function updateDirectoryEntry(
  actor: Actor,
  kind: Kind,
  id: string,
  p: { name?: string | undefined; specialty?: string | null | undefined },
): Promise<void> {
  requireAdmin(actor)
  const t = tableOf(kind)
  const patch: Record<string, unknown> = {}
  if (p.name) Object.assign(patch, { name: p.name.trim(), nameNormalized: normalizeName(p.name) })
  if (kind === 'doctors' && p.specialty !== undefined) patch.specialty = p.specialty
  const r = await db()
    .update(t)
    .set(patch as never)
    .where(and(eq(t.id, id), eq(t.familyId, actor.familyId)))
    .returning({ id: t.id })
  if (!r.length) throw notFound()
  await reindexBy(kind, [id])
}

/** Merge duplicates into one entry: records are re-pointed, the others removed (E2E-505). */
export async function mergeDirectoryEntries(
  actor: Actor,
  kind: Kind,
  keepId: string,
  mergeIds: string[],
): Promise<void> {
  requireAdmin(actor)
  const t = tableOf(kind)
  const ids = [...new Set([keepId, ...mergeIds])]
  const rows = await db()
    .select({ id: t.id })
    .from(t)
    .where(and(inArray(t.id, ids), eq(t.familyId, actor.familyId)))
  if (rows.length !== ids.length || ids.length < 2) throw notFound()
  const others = ids.filter((x) => x !== keepId)
  await db().transaction(async (tx) => {
    await tx
      .update(records)
      .set(kind === 'doctors' ? { doctorId: keepId } : { facilityId: keepId })
      .where(and(eq(records.familyId, actor.familyId), inArray(fkOf(kind), others)))
    await tx.delete(t).where(inArray(t.id, others))
  })
  await reindexBy(kind, [keepId])
}

async function reindexBy(kind: Kind, ids: string[]) {
  const rows = await db()
    .select({ id: records.id })
    .from(records)
    .where(inArray(fkOf(kind), ids))
  for (const r of rows) await recordChanged(r.id)
}
