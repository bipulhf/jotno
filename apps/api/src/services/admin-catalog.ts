import { parseDrugCsv } from '@jotno/db/csv'
import { appSettings, plans } from '@jotno/db/schema/core'
import { drugs, labNameStats, labTests, vaccineScheduleItems } from '@jotno/db/schema/reference'
import { clock } from '@jotno/shared/clock'
import type {
  AdminDrug,
  AdminLabTest,
  AdminPlan,
  AdminSettings,
  AdminVaccineItem,
  DrugImportPreview,
} from '@jotno/shared/types/admin'
import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { enqueue } from '../jobs/queue'
import type { AiSettings } from './ai'
import { setting } from './billing'

/** Platform admin — reference data and settings (01 §14). No record tables here either. */

export async function listPlans(): Promise<AdminPlan[]> {
  const rows = await db().select().from(plans).orderBy(asc(plans.code))
  return rows.map((p) => ({
    code: p.code,
    nameEn: p.nameEn,
    nameBn: p.nameBn,
    limits: p.limits,
    priceMonth: Number(p.priceMonthBdt),
    priceYear: Number(p.priceYearBdt),
    active: p.active,
  }))
}

export async function updatePlan(code: string, p: Omit<AdminPlan, 'code'>): Promise<void> {
  const r = await db()
    .update(plans)
    .set({
      nameEn: p.nameEn,
      nameBn: p.nameBn,
      limits: p.limits,
      priceMonthBdt: String(p.priceMonth),
      priceYearBdt: String(p.priceYear),
      active: code === 'free' ? true : p.active,
    })
    .where(eq(plans.code, code))
    .returning({ code: plans.code })
  if (!r.length) throw notFound()
}

export async function getSettings(): Promise<AdminSettings> {
  return {
    bkashNumber: await setting('bkash_number', ''),
    graceDays: await setting('grace_days', 3),
    supportContact: await setting('support_contact', ''),
  }
}

export async function updateSettings(s: AdminSettings): Promise<void> {
  const put = (key: string, value: unknown) =>
    db()
      .insert(appSettings)
      .values({ key, value, updatedAt: clock.now() })
      .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: clock.now() } })
  await put('bkash_number', s.bkashNumber)
  await put('grace_days', s.graceDays)
  await put('support_contact', s.supportContact)
}

/** Chat model and reasoning effort for Ask (applies within 30 s, no restart). */
export async function updateAiSettings(s: AiSettings): Promise<void> {
  for (const [key, value] of [
    ['chat_model', s.chatModel],
    ['chat_effort', s.chatEffort],
  ] as const)
    await db()
      .insert(appSettings)
      .values({ key, value, updatedAt: clock.now() })
      .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: clock.now() } })
}

// ── drugs ──
const toDrug = (d: typeof drugs.$inferSelect): AdminDrug => ({
  id: d.id,
  brandName: d.brandName,
  genericName: d.genericName,
  strength: d.strength,
  form: d.form,
  manufacturer: d.manufacturer,
  aliases: d.aliases,
  verified: d.verified,
  source: d.source,
})

export async function searchDrugs(q: string, page: number): Promise<{ items: AdminDrug[]; hasMore: boolean }> {
  const like = `%${q.trim()}%`
  const rows = await db()
    .select()
    .from(drugs)
    .where(q.trim() ? or(ilike(drugs.brandName, like), ilike(drugs.genericName, like)) : undefined)
    .orderBy(desc(drugs.verified), asc(drugs.brandName), asc(drugs.strength))
    .limit(51)
    .offset(page * 50)
  return { items: rows.slice(0, 50).map(toDrug), hasMore: rows.length > 50 }
}

type DrugInput = Omit<AdminDrug, 'id' | 'source'>

export async function createDrug(d: DrugInput): Promise<AdminDrug> {
  const [row] = await db()
    .insert(drugs)
    .values({ ...d, source: 'admin', createdAt: clock.now(), updatedAt: clock.now() })
    .returning()
  return toDrug(row as typeof drugs.$inferSelect)
}

export async function updateDrug(id: string, d: DrugInput): Promise<AdminDrug> {
  const [row] = await db()
    .update(drugs)
    .set({ ...d, updatedAt: clock.now() })
    .where(eq(drugs.id, id))
    .returning()
  if (!row) throw notFound()
  return toDrug(row)
}

/** Merge runs as a job: it re-points prescriptions, which the admin code never touches itself. */
export async function mergeDrugs(keepId: string, dropId: string): Promise<void> {
  if (keepId === dropId) throw new AppError(400, 'VALIDATION_FAILED', 'Pick two different drugs')
  const found = await db()
    .select({ id: drugs.id })
    .from(drugs)
    .where(or(eq(drugs.id, keepId), eq(drugs.id, dropId)))
  if (found.length !== 2) throw notFound()
  await enqueue('merge_drug', { keepId, dropId }, { priority: 3 })
}

/** CSV import, step 1: validate and show what would happen (nothing is written). */
export function previewDrugCsv(text: string): DrugImportPreview {
  const { rows, issues } = parseDrugCsv(text)
  return {
    valid: rows.length,
    issues,
    sample: rows.slice(0, 5).map((r) => ({ brandName: r.brandName, genericName: r.genericName, strength: r.strength })),
  }
}

/** CSV import, step 2: write the valid rows; rows with problems are skipped (they were shown in the preview). */
export async function commitDrugCsv(text: string): Promise<{ inserted: number; skipped: number }> {
  const { rows, issues } = parseDrugCsv(text)
  let inserted = 0
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500)
    const r = await db()
      .insert(drugs)
      .values(
        chunk.map((d) => ({ ...d, source: d.source || 'admin_csv', createdAt: clock.now(), updatedAt: clock.now() })),
      )
      .returning({ id: drugs.id })
    inserted += r.length
  }
  return { inserted, skipped: issues.length }
}

// ── lab tests ──
const toLab = (t: typeof labTests.$inferSelect): AdminLabTest => ({
  id: t.id,
  code: t.code,
  nameEn: t.nameEn,
  nameBn: t.nameBn,
  category: t.category,
  aliases: t.aliases,
  canonicalUnit: t.canonicalUnit,
})

export async function listLabTests(): Promise<AdminLabTest[]> {
  return (await db().select().from(labTests).orderBy(asc(labTests.category), asc(labTests.nameEn))).map(toLab)
}

export async function updateLabTest(id: string, p: Pick<AdminLabTest, 'nameEn' | 'nameBn' | 'aliases'>): Promise<void> {
  const r = await db()
    .update(labTests)
    .set({ nameEn: p.nameEn, nameBn: p.nameBn, aliases: [...new Set(p.aliases.map((a) => a.trim()).filter(Boolean))] })
    .where(eq(labTests.id, id))
    .returning({ id: labTests.id })
  if (!r.length) throw notFound()
}

/** Most frequent unmapped names (counts only — no result values, no families). */
export async function unmappedLabNames(): Promise<{ rawName: string; count: number }[]> {
  return db()
    .select({ rawName: labNameStats.rawName, count: labNameStats.count })
    .from(labNameStats)
    .orderBy(desc(labNameStats.count), asc(labNameStats.rawName))
    .limit(100)
}

/** One-click mapping: the name becomes an alias, and a job re-reads matching results. */
export async function mapLabName(rawName: string, testId: string): Promise<void> {
  const [t] = await db().select().from(labTests).where(eq(labTests.id, testId))
  if (!t) throw notFound()
  const name = rawName.trim()
  if (!t.aliases.some((a) => a.toLowerCase() === name.toLowerCase()))
    await db()
      .update(labTests)
      .set({ aliases: [...t.aliases, name] })
      .where(eq(labTests.id, testId))
  await db().delete(labNameStats).where(eq(labNameStats.rawName, name.toLowerCase()))
  await enqueue('remap_lab_name', { rawName: name }, { priority: 3 })
}

export const refreshUnmapped = () => enqueue('lab_name_stats', {}, { priority: 3 })

// ── vaccine schedule ──
export async function listVaccineSchedule(): Promise<AdminVaccineItem[]> {
  const rows = await db()
    .select()
    .from(vaccineScheduleItems)
    .where(eq(vaccineScheduleItems.program, 'BD_EPI'))
    .orderBy(asc(vaccineScheduleItems.dueAgeDays), asc(vaccineScheduleItems.vaccineCode))
  return rows.map((v) => ({
    id: v.id,
    vaccineCode: v.vaccineCode,
    doseNumber: v.doseNumber,
    labelEn: v.labelEn,
    labelBn: v.labelBn,
    dueAgeDays: v.dueAgeDays,
    notes: v.notes,
  }))
}

export async function updateVaccineItem(
  id: string,
  p: Pick<AdminVaccineItem, 'labelEn' | 'labelBn' | 'dueAgeDays' | 'notes'>,
): Promise<void> {
  const r = await db()
    .update(vaccineScheduleItems)
    .set(p)
    .where(and(eq(vaccineScheduleItems.id, id), eq(vaccineScheduleItems.program, 'BD_EPI')))
    .returning({ id: vaccineScheduleItems.id })
  if (!r.length) throw notFound()
}

export const drugCount = async () => (await db().select({ n: sql<number>`count(*)::int` }).from(drugs))[0]?.n ?? 0
