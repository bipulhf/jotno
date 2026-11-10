import { labResults, prescriptionItems } from '@jotno/db/schema/records'
import { drugs, labNameStats, labTests } from '@jotno/db/schema/reference'
import { clock } from '@jotno/shared/clock'
import { eq, isNull, sql } from 'drizzle-orm'
import { db } from '../db'
import { indexRecord } from '../services/indexing'
import { normalizeLabResult } from '../services/lab-normalize'

/**
 * Reference-data upkeep the admin panel asks for. These run as jobs so the admin code itself never
 * reads or writes records (03 §5.3): it only enqueues them.
 */

/** Names (lower-cased) of lab results with no catalogue test, and how often each appears. */
export async function refreshLabNameStats(): Promise<void> {
  const rows = await db()
    .select({ name: sql<string>`lower(trim(${labResults.rawName}))`, n: sql<number>`count(*)::int` })
    .from(labResults)
    .where(isNull(labResults.testId))
    .groupBy(sql`lower(trim(${labResults.rawName}))`)
  await db().transaction(async (tx) => {
    await tx.delete(labNameStats)
    if (rows.length)
      await tx.insert(labNameStats).values(rows.map((r) => ({ rawName: r.name, count: r.n, updatedAt: clock.now() })))
  })
}

/** After a name became an alias: re-normalise every unmapped result with that name, then refresh counts. */
export async function remapLabName(rawName: string): Promise<void> {
  const catalog = await db().select().from(labTests)
  const rows = await db()
    .select()
    .from(labResults)
    .where(sql`lower(trim(${labResults.rawName})) = ${rawName.trim().toLowerCase()} and ${labResults.testId} is null`)
  const touched = new Set<string>()
  for (const r of rows) {
    const n = normalizeLabResult(
      {
        rawName: r.rawName,
        panel: r.panel,
        valueText: r.valueText ?? '',
        valueNumber: r.valueNum === null ? null : Number(r.valueNum),
        unit: r.unitRaw,
      },
      catalog,
    )
    if (!n.testId) continue
    await db()
      .update(labResults)
      .set({
        testId: n.testId,
        valueCanonical: n.valueCanonical === null ? null : String(n.valueCanonical),
        unitCanonical: n.unitCanonical,
      })
      .where(eq(labResults.id, r.id))
    touched.add(r.recordId)
  }
  for (const id of touched) await indexRecord(id)
  await refreshLabNameStats()
}

/** Merge a duplicate drug into the one kept: aliases join, medicines point at the kept drug, the duplicate goes. */
export async function mergeDrug(keepId: string, dropId: string): Promise<void> {
  await db().transaction(async (tx) => {
    const [keep] = await tx.select().from(drugs).where(eq(drugs.id, keepId))
    const [drop] = await tx.select().from(drugs).where(eq(drugs.id, dropId))
    if (!keep || !drop || keep.id === drop.id) return
    const aliases = [...new Set([...keep.aliases, ...drop.aliases, drop.brandName])].filter(
      (a) => a.toLowerCase() !== keep.brandName.toLowerCase(),
    )
    await tx.update(drugs).set({ aliases, updatedAt: clock.now() }).where(eq(drugs.id, keepId))
    await tx.update(prescriptionItems).set({ drugId: keepId }).where(eq(prescriptionItems.drugId, dropId))
    await tx.delete(drugs).where(eq(drugs.id, dropId))
  })
}
