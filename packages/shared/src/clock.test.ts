import { afterEach, expect, test } from 'bun:test'
import { clock } from './clock'

afterEach(() => clock.reset())

test('frozen clock and advance', () => {
  clock.setNow('2026-11-09T04:00:00Z')
  expect(clock.now().toISOString()).toBe('2026-11-09T04:00:00.000Z')
  clock.advance(60_000)
  expect(clock.now().toISOString()).toBe('2026-11-09T04:01:00.000Z')
  expect(clock.isFake()).toBe(true)
})

test('offset clock', () => {
  const before = Date.now()
  clock.advance(3_600_000)
  expect(clock.nowMs()).toBeGreaterThanOrEqual(before + 3_600_000)
  clock.reset()
  expect(clock.isFake()).toBe(false)
})
