import { afterEach, expect, test } from 'bun:test'
import { clock } from '@jotno/shared/clock'
import { clearRateLimits, countHits, lock, lockRemaining, recordHit, takeToken } from '../src/auth/rate-limit'

afterEach(async () => {
  await clearRateLimits()
  clock.reset()
})

test('sliding window', async () => {
  clock.setNow('2026-11-09T04:00:00Z')
  for (let i = 0; i < 3; i++) expect(await takeToken('k', 3, 60_000)).toBe(0)
  expect(await takeToken('k', 3, 60_000)).toBe(60)
  clock.advance(30_000)
  expect(await takeToken('k', 3, 60_000)).toBe(30)
  clock.advance(30_001)
  expect(await takeToken('k', 3, 60_000)).toBe(0)
})

test('locks expire', async () => {
  clock.setNow('2026-11-09T04:00:00Z')
  await lock('p', 15 * 60_000)
  expect(await lockRemaining('p')).toBe(900)
  clock.advance(14 * 60_000)
  expect(await lockRemaining('p')).toBe(60)
  clock.advance(60_000)
  expect(await lockRemaining('p')).toBe(0)
})

test('count hits', async () => {
  clock.setNow('2026-11-09T04:00:00Z')
  await recordHit('x')
  await recordHit('x')
  expect(await countHits('x', 1000)).toBe(2)
  clock.advance(1001)
  expect(await countHits('x', 1000)).toBe(0)
})
