import { afterEach, expect, test } from 'bun:test'
import { clock } from '@jotno/shared/clock'
import { clearRateLimits, countHits, lock, lockRemaining, recordHit, takeToken } from './rate-limit'

afterEach(() => {
  clearRateLimits()
  clock.reset()
})

test('sliding window', () => {
  clock.setNow('2026-11-09T04:00:00Z')
  for (let i = 0; i < 3; i++) expect(takeToken('k', 3, 60_000)).toBe(0)
  expect(takeToken('k', 3, 60_000)).toBe(60)
  clock.advance(30_000)
  expect(takeToken('k', 3, 60_000)).toBe(30)
  clock.advance(30_001)
  expect(takeToken('k', 3, 60_000)).toBe(0)
})

test('locks expire', () => {
  clock.setNow('2026-11-09T04:00:00Z')
  lock('p', 15 * 60_000)
  expect(lockRemaining('p')).toBe(900)
  clock.advance(14 * 60_000)
  expect(lockRemaining('p')).toBe(60)
  clock.advance(60_000)
  expect(lockRemaining('p')).toBe(0)
})

test('count hits', () => {
  clock.setNow('2026-11-09T04:00:00Z')
  recordHit('x')
  recordHit('x')
  expect(countHits('x', 1000)).toBe(2)
  clock.advance(1001)
  expect(countHits('x', 1000)).toBe(0)
})
