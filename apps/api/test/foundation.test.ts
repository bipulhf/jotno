import { beforeAll, describe, expect, test } from 'bun:test'
import { clock } from '@jotno/shared/clock'
import { drainQueue, enqueue, registerJob, STUCK_AFTER_MS } from '../src/jobs/queue'
import { registerScheduledTask, schedulerTick } from '../src/jobs/scheduler'
import { Client, resetAll } from './helpers'

beforeAll(async () => {
  await resetAll()
})

describe('foundation', () => {
  test('health reports db and storage', async () => {
    const r = await new Client().get<{ ok: boolean; db: boolean; storage: boolean }>('/api/health')
    expect(r.status).toBe(200)
    expect(r.body).toEqual({ ok: true, db: true, storage: true })
    expect(r.headers.get('x-request-id')).toBeTruthy()
    expect(r.headers.get('x-content-type-options')).toBe('nosniff')
  })

  test('unknown route → 404 json', async () => {
    const r = await new Client().get<{ error: { code: string } }>('/api/v1/nope')
    expect(r.status).toBe(404)
    expect(r.body.error.code).toBe('NOT_FOUND')
  })

  test('CSRF: non-GET without header or with foreign origin is rejected', async () => {
    const c = new Client()
    const noHeader = await c.req('POST', '/api/v1/anything', {}, { 'x-jotno': '0' })
    expect(noHeader.status).toBe(403)
    const badOrigin = await c.req('POST', '/api/v1/anything', {}, { origin: 'https://evil.example' })
    expect(badOrigin.status).toBe(403)
    expect((badOrigin.body as { error: { code: string } }).error.code).toBe('CSRF_FAILED')
    const ok = await c.req('POST', '/api/v1/anything', {})
    expect(ok.status).toBe(404)
  })

  test('test clock can be set and advanced', async () => {
    const c = new Client()
    const set = await c.post<{ now: string }>('/api/__test/clock', { set: '2026-11-09T10:00:00+06:00' })
    expect(set.body.now).toBe('2026-11-09T04:00:00.000Z')
    const adv = await c.post<{ now: string }>('/api/__test/clock', { advanceMs: 3_600_000 })
    expect(adv.body.now).toBe('2026-11-09T05:00:00.000Z')
    expect(clock.now().toISOString()).toBe('2026-11-09T05:00:00.000Z')
  })

  test('job queue: success, retry with backoff, final failure', async () => {
    let calls = 0
    registerJob('t_ok', async () => {
      calls++
    })
    registerJob('t_fail', async () => {
      throw new Error('boom')
    })
    await enqueue('t_ok', {})
    await enqueue('t_fail', {}, { maxAttempts: 2 })
    const first = await drainQueue()
    expect(calls).toBe(1)
    expect(first.done).toBe(1)
    expect(first.retry).toBe(1)
    clock.advance(31_000)
    const second = await drainQueue()
    expect(second.failed).toBe(1)
  })

  test('a job past its own time limit is told to stop and tried again later', async () => {
    let stopped = false
    registerJob(
      't_slow',
      (_p, _job, signal) =>
        new Promise((_, reject) => {
          signal.addEventListener('abort', () => {
            stopped = true
            reject(signal.reason)
          })
        }),
      { timeoutMs: 40 },
    )
    await enqueue('t_slow', {})
    const r = await drainQueue()
    expect(r.retry).toBe(1)
    expect(stopped).toBe(true)
    // a limit at or past the stuck-job threshold would let a second worker take a job that is still alive
    expect(() => registerJob('t_too_long', async () => {}, { timeoutMs: STUCK_AFTER_MS })).toThrow()
  })

  test('dedupe key makes enqueue idempotent', async () => {
    const a = await enqueue('noop', {}, { dedupeKey: 'x1' })
    const b = await enqueue('noop', {}, { dedupeKey: 'x1' })
    expect(a).toBeTruthy()
    expect(b).toBeNull()
  })

  test('scheduler enqueues each slot once', async () => {
    registerScheduledTask({ name: 't_daily', jobType: 'noop', slot: (now) => now.toISOString().slice(0, 10) })
    const now = new Date('2026-11-09T05:00:00Z')
    const n1 = await schedulerTick(now)
    const n2 = await schedulerTick(now)
    expect(n1).toBeGreaterThanOrEqual(1)
    expect(n2).toBe(0)
  })

  test('run-jobs endpoint drains the queue', async () => {
    const r = await new Client().post<{ done: number }>('/api/__test/run-jobs')
    expect(r.status).toBe(200)
    expect(typeof r.body.done).toBe('number')
  })
})
