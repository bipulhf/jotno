import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { sql } from 'drizzle-orm'
import { createDb, createSql, type Db } from './client'
import { parseDrugCsv } from './csv'
import { importDgdaDrugs } from './import-drugs'
import { drugxFile, importDrugx } from './import-drugx'
import { appSettings, plans } from './schema/core'
import { drugs, type LabConversion, labTests, vaccineScheduleItems } from './schema/reference'

const seedPath = (name: string) => fileURLToPath(new URL(`../seed-data/${name}`, import.meta.url))
const seedFile = (name: string) => readFileSync(seedPath(name), 'utf8')
/** DGDA allopathic medicine export as downloaded (see docs/DECISIONS.md, 2026-11-09). */
export const DGDA_EXPORT = 'dgda-medicine-export.csv'

type LabSeed = {
  code: string
  name_en: string
  name_bn: string
  category: string
  aliases: string[]
  canonical_unit: string
  conversions: LabConversion[]
  value_type: 'numeric' | 'qualitative'
}
type EpiSeed = {
  vaccine_code: string
  dose_number: number
  due_age_days: number
  label_en: string
  label_bn: string
  notes?: string
}

export const DEFAULT_PLANS = [
  {
    code: 'free',
    nameEn: 'Free',
    nameBn: 'ফ্রি',
    limits: { members: 4, ai_uploads_month: 20, ai_questions_month: 30, storage_mb: 500 },
    priceMonthBdt: '0',
    priceYearBdt: '0',
  },
  {
    code: 'plus',
    nameEn: 'Jotno Plus',
    nameBn: 'যত্ন প্লাস',
    limits: { members: 15, ai_uploads_month: 200, ai_questions_month: 300, storage_mb: 10240 },
    priceMonthBdt: '149',
    priceYearBdt: '1490',
  },
] as const

export const DEFAULT_SETTINGS: Record<string, unknown> = {
  bkash_number: '01700000000',
  grace_days: 3,
  support_contact: 'support@jotno.example',
}

/** Idempotent: inserts reference rows that are missing; never overwrites admin edits. */
export async function seedReference(db: Db): Promise<void> {
  for (const p of DEFAULT_PLANS) {
    await db
      .insert(plans)
      .values({ ...p, limits: { ...p.limits } })
      .onConflictDoNothing()
  }
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.insert(appSettings).values({ key, value }).onConflictDoNothing()
  }
  const [{ n: drugCount } = { n: 0 }] = (await db.execute(sql`select count(*)::int as n from drugs`)) as unknown as {
    n: number
  }[]
  // DrugX (docs/DECISIONS.md, 2026-11-10) when DRUGX_CSV points at the export: imported once, replacing the
  // older register and re-linking records; tests always keep the small deterministic sample
  const drugxPath = process.env.DRUGX_CSV
  if (process.env.NODE_ENV !== 'test' && drugxPath && existsSync(drugxPath)) {
    const [{ n: drugxCount } = { n: 0 }] = (await db.execute(
      sql`select count(*)::int as n from drugs where source = 'drugx'`,
    )) as unknown as { n: number }[]
    if (drugxCount === 0) {
      const r = await importDrugx(db, drugxFile(drugxPath), seedFile('drugs-bd-sample.csv'))
      console.log(
        `drugx: ${r.upsertedBrands} brands written, ${r.relinkedItems} items re-linked, ${r.deleted} old rows deleted`,
      )
    }
  } else if (drugCount === 0) {
    // otherwise the DGDA register everywhere except tests, which keep the small deterministic sample
    if (process.env.NODE_ENV !== 'test' && existsSync(seedPath(DGDA_EXPORT))) {
      await importDgdaDrugs(db, seedFile(DGDA_EXPORT), seedFile('drugs-bd-sample.csv'))
    } else {
      const { rows } = parseDrugCsv(seedFile('drugs-bd-sample.csv'))
      if (rows.length) await db.insert(drugs).values(rows)
    }
  }
  const labs = (JSON.parse(seedFile('lab-tests.json')) as { tests: LabSeed[] }).tests
  for (const t of labs) {
    await db
      .insert(labTests)
      .values({
        code: t.code,
        nameEn: t.name_en,
        nameBn: t.name_bn,
        category: t.category,
        aliases: t.aliases,
        canonicalUnit: t.canonical_unit ?? '',
        conversions: t.conversions ?? [],
        valueType: t.value_type,
      })
      .onConflictDoNothing()
  }
  const epi = JSON.parse(seedFile('bd-epi-schedule.json')) as { _program: string; items: EpiSeed[] }
  for (const it of epi.items) {
    await db
      .insert(vaccineScheduleItems)
      .values({
        program: epi._program,
        vaccineCode: it.vaccine_code,
        doseNumber: it.dose_number,
        labelEn: it.label_en,
        labelBn: it.label_bn,
        dueAgeDays: it.due_age_days,
        notes: it.notes ?? null,
      })
      .onConflictDoNothing()
  }
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL ?? 'postgres://jotno:jotno@localhost:55432/jotno'
  const client = createSql(url, { max: 1 })
  await seedReference(createDb(client))
  await client.end()
  console.log('reference data seeded')
}
