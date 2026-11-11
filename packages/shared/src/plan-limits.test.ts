import { describe, expect, test } from 'bun:test'
import { LIFETIME_PERIOD, quotaPeriod, usagePeriod } from './plan-limits'

describe('plan quota period', () => {
  const now = new Date('2026-11-11T20:00:00Z')
  test('monthly by default, counted in the Dhaka calendar month', () => {
    expect(quotaPeriod({})).toBe('month')
    expect(usagePeriod({}, now)).toBe('2026-11')
    expect(usagePeriod({ quota_period: 'month' }, new Date('2026-11-30T19:00:00Z'))).toBe('2026-12')
  })
  test('lifetime plans count in one row that is never a month', () => {
    expect(quotaPeriod({ quota_period: 'lifetime' })).toBe('lifetime')
    expect(usagePeriod({ quota_period: 'lifetime' }, now)).toBe(LIFETIME_PERIOD)
  })
})
