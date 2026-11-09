import { readFileSync } from 'node:fs'
import { and, eq, isNotNull, notInArray, sql } from 'drizzle-orm'
import type { Db } from './client'

/** A database handle or an open transaction (anything with insert/select/delete). */
type DbLike = Pick<Db, 'insert' | 'select' | 'delete'>

import { parseDrugCsv } from './csv'
import { parseDgdaExport } from './dgda'
import { prescriptionItems } from './schema/records'
import { drugs } from './schema/reference'

const SAMPLE_SOURCE = 'sample-unverified'

/** Bangla / colloquial aliases from the sample sheet, keyed by lower-case brand name. */
export function aliasesByBrand(sampleCsv: string): Map<string, string[]> {
  const out = new Map<string, string[]>()
  for (const r of parseDrugCsv(sampleCsv).rows) {
    const k = r.brandName.toLowerCase()
    out.set(k, [...new Set([...(out.get(k) ?? []), ...r.aliases])])
  }
  return out
}

/**
 * Upsert the DGDA export (keyed by DAR number) and retire unreferenced sample rows.
 * Safe to re-run with a newer export: existing ids stay, so prescription links survive.
 */
export async function importDgdaDrugs(
  db: DbLike,
  exportCsv: string,
  sampleCsv: string,
): Promise<{ upserted: number; skipped: number; sampleRemoved: number }> {
  const { rows, skipped } = parseDgdaExport(exportCsv)
  const aliases = aliasesByBrand(sampleCsv)
  const withAliases = rows.map((r) => ({ ...r, aliases: aliases.get(r.brandName.toLowerCase()) ?? [] }))
  for (let i = 0; i < withAliases.length; i += 1000) {
    await db
      .insert(drugs)
      .values(withAliases.slice(i, i + 1000))
      .onConflictDoUpdate({
        target: drugs.registrationNo,
        set: {
          brandName: sql`excluded.brand_name`,
          genericName: sql`excluded.generic_name`,
          strength: sql`excluded.strength`,
          form: sql`excluded.form`,
          manufacturer: sql`excluded.manufacturer`,
          aliases: sql`excluded.aliases`,
          verified: sql`excluded.verified`,
          source: sql`excluded.source`,
          updatedAt: sql`now()`,
        },
      })
  }
  const used = db
    .select({ id: prescriptionItems.drugId })
    .from(prescriptionItems)
    .where(isNotNull(prescriptionItems.drugId))
  const removed = await db
    .delete(drugs)
    .where(and(eq(drugs.source, SAMPLE_SOURCE), notInArray(drugs.id, used)))
    .returning({ id: drugs.id })
  return { upserted: rows.length, skipped, sampleRemoved: removed.length }
}

if (import.meta.main) {
  const path = process.argv[2]
  if (!path) {
    console.error('usage: bun run db:import:drugs <dgda-medicine-export.csv>')
    process.exit(1)
  }
  const { createDb, createSql } = await import('./client')
  const url = process.env.DATABASE_URL ?? 'postgres://jotno:jotno@localhost:55432/jotno'
  const client = createSql(url, { max: 1 })
  const sample = readFileSync(new URL('../seed-data/drugs-bd-sample.csv', import.meta.url), 'utf8')
  const res = await importDgdaDrugs(createDb(client), readFileSync(path, 'utf8'), sample)
  await client.end()
  console.log(`drugs: ${res.upserted} upserted, ${res.skipped} skipped, ${res.sampleRemoved} sample rows removed`)
}
