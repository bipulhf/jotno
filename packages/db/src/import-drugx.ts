import { createReadStream, readFileSync } from 'node:fs'
import { eq, inArray, notInArray, sql } from 'drizzle-orm'
import type { Db } from './client'
import { DRUGX_SOURCE, type DrugxBrand, type DrugxGeneric, readDrugx } from './drugx'
import { aliasesByBrand } from './import-drugs'
import { members } from './schema/identity'
import { prescriptionItems } from './schema/records'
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
  /** Prescription items and allergies moved from an old row to its DrugX row. */
  relinkedItems: number
  relinkedAllergies: number
  /** References to old rows with no DrugX match: the link is cleared, the text as written stays. */
  unlinkedItems: number
  unlinkedAllergies: number
  deleted: number
}

/** Rows kept besides DrugX: medicines an admin added by hand or by CSV upload, found on MedEx, or saved by families. */
export const KEPT_SOURCES = [DRUGX_SOURCE, 'admin', 'csv-import', 'medex', 'user']

/** Too many records would lose their medicine link: nothing was changed. */
export class RelinkTooLow extends Error {
  constructor(
    readonly unmatched: string[],
    readonly share: number,
  ) {
    super(`${Math.round(share * 100)}% of linked prescription items have no DrugX match; nothing was deleted`)
  }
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
 * Old row → its DrugX row, for every old row a record points at: same brand (case and spaces ignored), same
 * strength (spaces ignored) and same form; else same brand and strength. Still-produced brands win ties.
 */
async function relinkMap(tx: Tx): Promise<Map<string, { to: string | null; name: string }>> {
  const rows = (await tx.execute(sql`
    with referenced as (
      select drug_id as id from ${prescriptionItems} where drug_id is not null
      union
      select (a->>'drugId')::uuid from ${members} m, jsonb_array_elements(m.allergies) a
       where a->>'drugId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    ), retired as (
      select d.id, d.brand_name, d.strength, d.form from ${drugs} d join referenced r using (id)
       where d.source not in (${sql.join(
         KEPT_SOURCES.map((x) => sql`${x}`),
         sql`, `,
       )})
    )
    select r.id as old_id, r.brand_name as name, coalesce(
      (select n.id from ${drugs} n
        where n.source = ${DRUGX_SOURCE}
          and regexp_replace(lower(n.brand_name), '\s+', '', 'g') = regexp_replace(lower(r.brand_name), '\s+', '', 'g')
          and regexp_replace(lower(coalesce(n.strength, '')), '\s+', '', 'g') = regexp_replace(lower(coalesce(r.strength, '')), '\s+', '', 'g')
          and coalesce(n.form, '') = coalesce(r.form, '')
        order by n.in_production desc nulls last, n.external_id limit 1),
      (select n.id from ${drugs} n
        where n.source = ${DRUGX_SOURCE}
          and regexp_replace(lower(n.brand_name), '\s+', '', 'g') = regexp_replace(lower(r.brand_name), '\s+', '', 'g')
          and regexp_replace(lower(coalesce(n.strength, '')), '\s+', '', 'g') = regexp_replace(lower(coalesce(r.strength, '')), '\s+', '', 'g')
        order by n.in_production desc nulls last, n.external_id limit 1)
    ) as new_id
    from retired r`)) as unknown as { old_id: string; name: string; new_id: string | null }[]
  return new Map(rows.map((r) => [r.old_id, { to: r.new_id, name: r.name }]))
}

/**
 * Point records at the DrugX rows, then delete every row that is neither DrugX nor added by an admin.
 * Refuses (and changes nothing) when more than 5% of linked prescription items would be left unlinked.
 */
async function relinkAndClear(
  tx: Tx,
): Promise<
  Pick<DrugxImportResult, 'relinkedItems' | 'relinkedAllergies' | 'unlinkedItems' | 'unlinkedAllergies' | 'deleted'>
> {
  const map = await relinkMap(tx)
  const old = [...map.keys()]
  let relinkedItems = 0
  let unlinkedItems = 0
  const unmatched = new Set<string>()
  if (old.length) {
    const items = await tx
      .select({ id: prescriptionItems.id, drugId: prescriptionItems.drugId })
      .from(prescriptionItems)
      .where(inArray(prescriptionItems.drugId, old))
    for (const it of items) {
      const m = it.drugId ? map.get(it.drugId) : undefined
      if (m?.to) relinkedItems++
      else {
        unlinkedItems++
        if (m) unmatched.add(m.name)
      }
    }
    const share = items.length ? unlinkedItems / items.length : 0
    if (share > 0.05) throw new RelinkTooLow([...unmatched].sort(), share)
    for (const [from, m] of map) {
      if (!m.to) continue
      await tx.update(prescriptionItems).set({ drugId: m.to }).where(eq(prescriptionItems.drugId, from))
    }
  }
  // allergies keep the drug id inside jsonb: rewrite the few members that point at an old row
  let relinkedAllergies = 0
  let unlinkedAllergies = 0
  if (old.length) {
    const linked = await tx
      .select({ id: members.id, allergies: members.allergies })
      .from(members)
      .where(sql`exists (select 1 from jsonb_array_elements(${members.allergies}) a where a->>'drugId' in ${old})`)
    for (const mem of linked) {
      const allergies = mem.allergies.map((a) => {
        const m = a.drugId ? map.get(a.drugId) : undefined
        if (!m) return a
        if (m.to) relinkedAllergies++
        else unlinkedAllergies++
        return { ...a, drugId: m.to }
      })
      await tx.update(members).set({ allergies }).where(eq(members.id, mem.id))
    }
  }
  const deleted = await tx.delete(drugs).where(notInArray(drugs.source, KEPT_SOURCES)).returning({ id: drugs.id })
  return { relinkedItems, relinkedAllergies, unlinkedItems, unlinkedAllergies, deleted: deleted.length }
}

/**
 * Import the DrugX dataset in one transaction: generics first, then brands keyed by the DrugX brand id
 * (existing ids stay, so links from records survive a refresh), then records re-pointed from the old
 * register to DrugX and the old rows deleted.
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
    const cleared = await relinkAndClear(tx)
    return { brands: brands.length, generics: generics.length, skipped, upsertedBrands, upsertedGenerics, ...cleared }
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
  try {
    const r = await importDrugx(createDb(client), drugxFile(path), sampleCsv())
    const secs = ((performance.now() - started) / 1000).toFixed(1)
    console.log(
      `drugx: ${r.brands} brands and ${r.generics} generics read (${r.skipped} rows skipped); ` +
        `${r.upsertedBrands} brands and ${r.upsertedGenerics} generics written; ` +
        `re-linked ${r.relinkedItems} prescription items and ${r.relinkedAllergies} allergies; ` +
        `left unlinked ${r.unlinkedItems} items and ${r.unlinkedAllergies} allergies (text kept); ` +
        `deleted ${r.deleted} old rows; ${secs}s`,
    )
  } catch (e) {
    if (!(e instanceof RelinkTooLow)) throw e
    // brand names from the old register only, never anything a family wrote
    console.error(`${e.message}. Brands without a DrugX match:\n${e.unmatched.join('\n')}`)
    process.exitCode = 1
  } finally {
    await client.end()
  }
}
