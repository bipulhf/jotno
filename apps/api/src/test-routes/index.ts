import { families } from '@jotno/db/schema/identity'
import { pushSink } from '@jotno/db/schema/notifications'
import { seedReference } from '@jotno/db/seed-reference'
import { clock } from '@jotno/shared/clock'
import { asc, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { clearRateLimits } from '../auth/rate-limit'
import { env, setEnvForTests } from '../config'
import { db, sql } from '../db'
import { AppError } from '../http/errors'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { drainQueue } from '../jobs/queue'
import { schedulerTick } from '../jobs/scheduler'
import { clearSinkOutbox, sinkOutbox } from '../services/sms'
import { ensureBucket } from '../storage/s3'
import { saveTestClock } from './clock-store'
import { runScenario, SCENARIOS } from './scenarios'

export const DEFAULT_TEST_NOW = '2026-11-09T10:00:00+06:00'

export async function resetDatabase(): Promise<void> {
  const tables = await sql()<{ tablename: string }[]>`select tablename from pg_tables where schemaname = 'public'`
  if (tables.length > 0) {
    const list = tables.map((t) => `"public"."${t.tablename}"`).join(', ')
    await sql().unsafe(`truncate ${list} restart identity cascade`)
  }
  await seedReference(db())
  await clearRateLimits()
}

export const testRoutes = new Hono<AppEnv>()
  .post('/reset', async (c) => {
    await resetDatabase()
    clock.setNow(DEFAULT_TEST_NOW)
    await saveTestClock()
    await ensureBucket()
    return c.json({ ok: true, now: clock.now().toISOString() })
  })
  .post('/seed', v('json', z.object({ scenario: z.enum(SCENARIOS) })), async (c) => {
    const { scenario } = c.req.valid('json')
    const result = await runScenario(scenario)
    // seeded records are searchable straight away (their index jobs run now)
    await drainQueue()
    return c.json({ ok: true, ...result })
  })
  .post(
    '/clock',
    v(
      'json',
      z.object({ set: z.string().optional(), advanceMs: z.number().optional(), reset: z.boolean().optional() }),
    ),
    async (c) => {
      const body = c.req.valid('json')
      if (body.reset) clock.reset()
      if (body.set) clock.setNow(body.set)
      if (typeof body.advanceMs === 'number') clock.advance(body.advanceMs)
      await saveTestClock()
      return c.json({ now: clock.now().toISOString() })
    },
  )
  .post('/run-jobs', async (c) => {
    const scheduled = await schedulerTick(clock.now())
    const stats = await drainQueue()
    return c.json({ scheduled, ...stats })
  })
  .post('/storage', v('json', z.object({ familyId: z.string().uuid(), mb: z.number() })), async (c) => {
    const { familyId, mb } = c.req.valid('json')
    await db()
      .update(families)
      .set({ storageBytes: Math.round(mb * 1024 * 1024) })
      .where(eq(families.id, familyId))
    return c.json({ ok: true })
  })
  .get('/notifications', async (c) => {
    const userId = c.req.query('userId') ?? ''
    const rows = await db().select().from(pushSink).where(eq(pushSink.userId, userId)).orderBy(asc(pushSink.createdAt))
    return c.json({ notifications: rows.map((r) => ({ payload: r.payload, createdAt: r.createdAt.toISOString() })) })
  })
  // SMS verification is off in most tests; a test that covers it switches the sink on and off again
  .post('/sms-mode', v('json', z.object({ mode: z.enum(['off', 'sink']) })), async (c) => {
    setEnvForTests({ ...env(), SMS_MODE: c.req.valid('json').mode })
    clearSinkOutbox()
    return c.json({ ok: true })
  })
  .get('/sms', async (c) => {
    const to = c.req.query('to') ?? ''
    return c.json({ messages: sinkOutbox().filter((m) => m.phone === to) })
  })
  .get('/emails', async (c) => {
    const to = c.req.query('to') ?? ''
    const api = process.env.MAILPIT_API_URL
    if (!api) throw new AppError(400, 'BAD_REQUEST', 'MAILPIT_API_URL not set')
    const res = await fetch(`${api}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)
    const list = (await res.json()) as { messages?: { ID: string; Subject: string }[] }
    const out: { subject: string; text: string }[] = []
    for (const m of list.messages ?? []) {
      const full = (await (await fetch(`${api}/api/v1/message/${m.ID}`)).json()) as { Text?: string; Subject?: string }
      out.push({ subject: full.Subject ?? m.Subject, text: full.Text ?? '' })
    }
    return c.json({ emails: out })
  })
