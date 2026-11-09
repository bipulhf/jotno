import { fileURLToPath } from 'node:url'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { createDb, createSql } from './client'

export const MIGRATIONS_DIR = fileURLToPath(new URL('../migrations', import.meta.url))

export async function runMigrations(url: string): Promise<void> {
  const sql = createSql(url, { max: 1 })
  try {
    await migrate(createDb(sql), { migrationsFolder: MIGRATIONS_DIR })
  } finally {
    await sql.end()
  }
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL ?? 'postgres://jotno:jotno@localhost:55432/jotno'
  await runMigrations(url)
  console.log('migrations applied')
}
