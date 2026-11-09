import { sql } from 'drizzle-orm'
import { createDb, createSql, type Db } from './client'
import { appSettings, plans } from './schema/core'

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
  await db.execute(sql`select 1`)
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL ?? 'postgres://jotno:jotno@localhost:55432/jotno'
  const client = createSql(url, { max: 1 })
  await seedReference(createDb(client))
  await client.end()
  console.log('reference data seeded')
}
