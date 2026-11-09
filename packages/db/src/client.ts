import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'

export type Sql = ReturnType<typeof postgres>

export function createSql(url: string, opts: { max?: number } = {}): Sql {
  return postgres(url, { max: opts.max ?? 10, onnotice: () => {}, idle_timeout: 30, connect_timeout: 10 })
}

export function createDb(sql: Sql) {
  return drizzle(sql)
}

export type Db = ReturnType<typeof createDb>
