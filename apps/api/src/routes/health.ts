import { Hono } from 'hono'
import { sql } from '../db'
import type { AppEnv } from '../http/types'
import { storageHealthy } from '../storage/s3'

export const healthRoutes = new Hono<AppEnv>().get('/', async (c) => {
  let dbOk = false
  try {
    await sql()`select 1`
    dbOk = true
  } catch {
    dbOk = false
  }
  const storageOk = await storageHealthy()
  const ok = dbOk && storageOk
  return c.json({ ok, db: dbOk, storage: storageOk }, ok ? 200 : 503)
})
