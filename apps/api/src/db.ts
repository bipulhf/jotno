import { createDb, createSql, type Db, type Sql } from '@jotno/db/client'
import { env } from './config'

let sqlClient: Sql | null = null
let dbClient: Db | null = null

export function sql(): Sql {
  if (!sqlClient) sqlClient = createSql(env().DATABASE_URL, { max: env().NODE_ENV === 'test' ? 20 : 10 })
  return sqlClient
}

export function db(): Db {
  if (!dbClient) dbClient = createDb(sql())
  return dbClient
}

export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
export type DbOrTx = Db | Tx

export async function closeDb(): Promise<void> {
  if (sqlClient) await sqlClient.end({ timeout: 5 })
  sqlClient = null
  dbClient = null
}
