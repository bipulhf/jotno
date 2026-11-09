import { describe, expect, test } from 'bun:test'
import { parseDosePattern } from '../rx/dose'
import {
  DEFAULT_SLOTS,
  dhakaDate,
  dhakaInstant,
  dhakaTime,
  followUpSchedule,
  medicineSchedule,
  nextOccurrence,
  occurrences,
  vaccineSchedule,
} from './schedule'

const iso = (ds: Date[]) => ds.map((d) => `${dhakaDate(d)} ${dhakaTime(d)}`)

describe('Asia/Dhaka (UTC+6, no DST)', () => {
  test('wall time ↔ instant, across the year (no DST jumps)', () => {
    for (const day of ['2026-01-15', '2026-03-29', '2026-10-25', '2026-12-31']) {
      const d = dhakaInstant(day, '08:00')
      expect(d.toISOString()).toBe(`${day}T02:00:00.000Z`)
      expect(dhakaTime(d)).toBe('08:00')
    }
    expect(dhakaDate(new Date('2026-11-08T19:30:00Z'))).toBe('2026-11-09')
  })
})

describe('slot schedules', () => {
  const s = {
    type: 'slots' as const,
    slots: parseDosePattern('1+0+1')?.slots ?? [],
    start: '2026-11-09',
    end: '2026-11-15',
  }
  test('1+0+1 for 7 days = morning and night each day, 14 doses', () => {
    const all = occurrences(s, DEFAULT_SLOTS, new Date('2026-11-01T00:00:00Z'), new Date('2026-12-01T00:00:00Z'))
    expect(all).toHaveLength(14)
    expect(iso(all).slice(0, 2)).toEqual(['2026-11-09 08:00', '2026-11-09 21:00'])
    expect(iso(all).at(-1)).toBe('2026-11-15 21:00')
  })
  test('window is (from, to]: a dose at exactly `from` is not repeated', () => {
    const at8 = dhakaInstant('2026-11-09', '08:00')
    expect(iso(occurrences(s, DEFAULT_SLOTS, at8, dhakaInstant('2026-11-09', '21:00')))).toEqual(['2026-11-09 21:00'])
    expect(iso(occurrences(s, DEFAULT_SLOTS, new Date(at8.getTime() - 60_000), at8))).toEqual(['2026-11-09 08:00'])
  })
  test('slot edits move the next delivery; four-part patterns use the evening slot', () => {
    const custom = { ...DEFAULT_SLOTS, morning: '07:30' }
    expect(dhakaTime(nextOccurrence(s, custom, dhakaInstant('2026-11-09', '22:00')) as Date)).toBe('07:30')
    const four = { ...s, slots: parseDosePattern('1+1+1+1')?.slots ?? [] }
    const day = occurrences(
      four,
      DEFAULT_SLOTS,
      dhakaInstant('2026-11-08', '23:59'),
      dhakaInstant('2026-11-09', '23:59'),
    )
    expect(iso(day)).toEqual(['2026-11-09 08:00', '2026-11-09 14:00', '2026-11-09 18:00', '2026-11-09 21:00'])
  })
  test('continuing course has no end; ended course has no next occurrence', () => {
    const cont = medicineSchedule({
      slots: ['night'],
      startDate: '2026-10-20',
      endDate: null,
      isContinuing: true,
      today: '2026-11-09',
    })
    expect(cont).toEqual({ type: 'slots', slots: ['night'], start: '2026-11-09', end: null })
    expect(nextOccurrence(cont as never, DEFAULT_SLOTS, dhakaInstant('2027-06-01', '22:00'))).not.toBeNull()
    expect(
      medicineSchedule({
        slots: ['night'],
        startDate: '2026-10-01',
        endDate: '2026-10-07',
        isContinuing: false,
        today: '2026-11-09',
      }),
    ).toBeNull()
    expect(
      medicineSchedule({ slots: [], startDate: '2026-11-09', endDate: null, isContinuing: true, today: '2026-11-09' }),
    ).toBeNull()
    const future = medicineSchedule({
      slots: ['morning'],
      startDate: '2026-11-12',
      endDate: '2026-11-18',
      isContinuing: false,
      today: '2026-11-09',
    })
    expect(future).toMatchObject({ start: '2026-11-12', end: '2026-11-18' })
  })
})

describe('once and repeat', () => {
  const now = dhakaInstant('2026-11-09', '10:00')
  test('follow-up: 09:00 the day before and on the day; past times dropped', () => {
    expect(iso((followUpSchedule('2026-12-09', now) as { at: string[] }).at.map((a) => new Date(a)))).toEqual([
      '2026-12-08 09:00',
      '2026-12-09 09:00',
    ])
    expect(iso((followUpSchedule('2026-11-10', now) as { at: string[] }).at.map((a) => new Date(a)))).toEqual([
      '2026-11-10 09:00',
    ])
    expect(followUpSchedule('2026-11-09', now)).toBeNull()
  })
  test('vaccine: 09:00 the day before', () => {
    expect(vaccineSchedule('2026-11-20', now)).toEqual({
      type: 'once',
      at: [dhakaInstant('2026-11-19', '09:00').toISOString()],
    })
    expect(vaccineSchedule('2026-11-10', now)).toBeNull()
  })
  test('repeat daily / weekly / monthly (month-end clamps)', () => {
    const win = (s: Parameters<typeof occurrences>[0]) =>
      iso(occurrences(s, DEFAULT_SLOTS, dhakaInstant('2026-01-30', '00:00'), dhakaInstant('2026-03-31', '23:59')))
    expect(win({ type: 'repeat', every: 'week', time: '09:30', start: '2026-02-02', end: '2026-02-20' })).toEqual([
      '2026-02-02 09:30',
      '2026-02-09 09:30',
      '2026-02-16 09:30',
    ])
    expect(win({ type: 'repeat', every: 'month', time: '10:00', start: '2026-01-31', end: null })).toEqual([
      '2026-01-31 10:00',
      '2026-02-28 10:00',
      '2026-03-31 10:00',
    ])
    expect(win({ type: 'repeat', every: 'day', time: '20:00', start: '2026-03-30', end: null })).toEqual([
      '2026-03-30 20:00',
      '2026-03-31 20:00',
    ])
  })
})
