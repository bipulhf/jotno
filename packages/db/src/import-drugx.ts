import { createReadStream, readFileSync } from 'node:fs'
import { inArray, sql } from 'drizzle-orm'
import type { Db } from './client'
import { DRUGX_SOURCE, type DrugxBrand, type DrugxGeneric, readDrugx } from './drugx'
import { aliasesByBrand } from './import-drugs'
import { drugGenerics, drugs } from './schema/reference'

/** A database handle or an open transaction. */
type DbLike = Pick<Db, 'transaction'>
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

export type DrugxImportResult = {
  brands: number
  generics: number
  skipped: number
  upsertedBrands: number
  upsertedGenerics: number
}

const BATCH = 1000

async function upsertGenerics(tx: Tx, generics: DrugxGeneric[]): Promise<number> {
  let changed = 0
  for (let i = 0; i < generics.length; i += BATCH) {
    const rows = await tx
      .insert(drugGenerics)
      .values(generics.slice(i, i + BATCH))
      .onConflictDoUpdate({
        target: drugGenerics.externalId,
        set: {
          name: sql`excluded.name`,
          therapeuticClass: sql`excluded.therapeutic_class`,
          sections: sql`excluded.sections`,
          monographUrl: sql`excluded.monograph_url`,
          updatedAt: sql`now()`,
        },
        // only rows that really changed are written, so a re-run of the same file changes nothing
        setWhere: sql`(${drugGenerics.name}, ${drugGenerics.therapeuticClass}, ${drugGenerics.sections}, ${drugGenerics.monographUrl})
          is distinct from (excluded.name, excluded.therapeutic_class, excluded.sections, excluded.monograph_url)`,
      })
      .returning({ id: drugGenerics.id })
    changed += rows.length
  }
  return changed
}

async function upsertBrands(
  tx: Tx,
  brands: DrugxBrand[],
  genericIds: Map<string, string>,
  aliases: Map<string, string[]>,
): Promise<number> {
  let changed = 0
  for (let i = 0; i < brands.length; i += BATCH) {
    const values = brands.slice(i, i + BATCH).map((b) => ({
      externalId: b.externalId,
      genericRef: genericIds.get(b.genericExternalId) ?? null,
      brandName: b.brandName,
      genericName: b.genericName,
      strength: b.strength,
      form: b.form,
      manufacturer: b.manufacturer,
      unitPrice: b.unitPrice,
      packageInfo: b.packageInfo,
      inProduction: b.inProduction,
      aliases: aliases.get(b.brandName.toLowerCase()) ?? [],
      verified: true,
      source: DRUGX_SOURCE,
    }))
    const rows = await tx
      .insert(drugs)
      .values(values)
      .onConflictDoUpdate({
        target: drugs.externalId,
        set: {
          genericRef: sql`excluded.generic_ref`,
          brandName: sql`excluded.brand_name`,
          genericName: sql`excluded.generic_name`,
          strength: sql`excluded.strength`,
          form: sql`excluded.form`,
          manufacturer: sql`excluded.manufacturer`,
          unitPrice: sql`excluded.unit_price`,
          packageInfo: sql`excluded.package_info`,
          inProduction: sql`excluded.in_production`,
          aliases: sql`excluded.aliases`,
          verified: sql`excluded.verified`,
          source: sql`excluded.source`,
          updatedAt: sql`now()`,
        },
        setWhere: sql`(${drugs.genericRef}, ${drugs.brandName}, ${drugs.genericName}, ${drugs.strength}, ${drugs.form},
            ${drugs.manufacturer}, ${drugs.unitPrice}, ${drugs.packageInfo}, ${drugs.inProduction}, ${drugs.aliases},
            ${drugs.verified}, ${drugs.source})
          is distinct from (excluded.generic_ref, excluded.brand_name, excluded.generic_name, excluded.strength,
            excluded.form, excluded.manufacturer, excluded.unit_price, excluded.package_info, excluded.in_production,
            excluded.aliases, excluded.verified, excluded.source)`,
      })
      .returning({ id: drugs.id })
    changed += rows.length
  }
  return changed
}

/**
 * Import the DrugX dataset in one transaction: generics first, then brands keyed by the DrugX brand id
 * (existing ids stay, so links from records survive a refresh).
 */
export async function importDrugx(
  db: DbLike,
  pieces: AsyncIterable<string> | Iterable<string>,
  sampleCsv: string,
): Promise<DrugxImportResult> {
  const { brands, generics, skipped } = await readDrugx(pieces)
  const aliases = aliasesByBrand(sampleCsv)
  return db.transaction(async (tx) => {
    const upsertedGenerics = await upsertGenerics(tx, generics)
    const ids = new Map<string, string>()
    const externals = generics.map((g) => g.externalId)
    for (let i = 0; i < externals.length; i += BATCH) {
      const rows = await tx
        .select({ id: drugGenerics.id, externalId: drugGenerics.externalId })
        .from(drugGenerics)
        .where(inArray(drugGenerics.externalId, externals.slice(i, i + BATCH)))
      for (const r of rows) ids.set(r.externalId, r.id)
    }
    const upsertedBrands = await upsertBrands(tx, brands, ids, aliases)
    return { brands: brands.length, generics: generics.length, skipped, upsertedBrands, upsertedGenerics }
  })
}

/** The export as a stream of text pieces (the file is too big to read into one string). */
export const drugxFile = (path: string): AsyncIterable<string> =>
  createReadStream(path, { encoding: 'utf8', highWaterMark: 1 << 20 }) as AsyncIterable<string>

export const sampleCsv = () => readFileSync(new URL('../seed-data/drugs-bd-sample.csv', import.meta.url), 'utf8')

if (import.meta.main) {
  const path = process.argv[2]
  if (!path) {
    console.error('usage: bun run db:import:drugs:drugx <drugx_allopathic_brands.csv>')
    process.exit(1)
  }
  const { createDb, createSql } = await import('./client')
  const url = process.env.DATABASE_URL ?? 'postgres://jotno:jotno@localhost:55432/jotno'
  const client = createSql(url, { max: 1 })
  const started = performance.now()
  const r = await importDrugx(createDb(client), drugxFile(path), sampleCsv())
  await client.end()
  const secs = ((performance.now() - started) / 1000).toFixed(1)
  console.log(
    `drugx: ${r.brands} brands and ${r.generics} generics read (${r.skipped} rows skipped); ` +
      `${r.upsertedBrands} brands and ${r.upsertedGenerics} generics written; ${secs}s`,
  )
}
