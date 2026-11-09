import { describe, expect, test } from 'bun:test'
import {
  addDays,
  addMonths,
  ageInMonths,
  ageInYears,
  diffDays,
  isIsoDate,
  monthPeriod,
  nextMonthStart,
  toLocalDate,
  toLocalTime,
  tzOffsetMinutes,
  zonedDateTime,
} from './dates'

describe('dates', () => {
  test('isIsoDate', () => {
    expect(isIsoDate('2026-02-28')).toBe(true)
    expect(isIsoDate('2026-02-30')).toBe(false)
    expect(isIsoDate('26-02-01')).toBe(false)
  })
  test('local date & time in Dhaka', () => {
    expect(toLocalDate(new Date('2026-11-08T19:00:00Z'))).toBe('2026-11-09')
    expect(toLocalTime(new Date('2026-11-09T02:00:00Z'))).toBe('08:00')
    expect(tzOffsetMinutes(new Date('2026-06-01T00:00:00Z'))).toBe(360)
  })
  test('zonedDateTime', () => {
    expect(zonedDateTime('2026-11-09', '08:00').toISOString()).toBe('2026-11-09T02:00:00.000Z')
    expect(zonedDateTime('2026-11-09', '00:00').toISOString()).toBe('2026-11-08T18:00:00.000Z')
    expect(zonedDateTime('2026-11-09', '08:00', 'UTC').toISOString()).toBe('2026-11-09T08:00:00.000Z')
  })
  test('add/diff', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2026-11-15', 2)).toBe('2027-01-15')
    expect(diffDays('2026-11-01', '2026-11-09')).toBe(8)
  })
  test('ages', () => {
    expect(ageInYears('1962-05-10', '2026-11-09')).toBe(64)
    expect(ageInYears('1962-12-10', '2026-11-09')).toBe(63)
    expect(ageInMonths('2026-07-09', '2026-11-09')).toBe(4)
    expect(ageInMonths('2026-07-10', '2026-11-09')).toBe(3)
    expect(ageInYears('2030-01-01', '2026-11-09')).toBe(0)
  })
  test('periods', () => {
    expect(monthPeriod(new Date('2026-11-30T19:00:00Z'))).toBe('2026-12')
    expect(nextMonthStart(new Date('2026-11-09T04:00:00Z')).toISOString()).toBe('2026-11-30T18:00:00.000Z')
  })
})
