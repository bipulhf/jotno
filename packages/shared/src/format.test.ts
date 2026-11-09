import { describe, expect, test } from 'bun:test'
import {
  banglaDayPeriod,
  formatBytes,
  formatClockTime,
  formatDate,
  formatNumber,
  formatRelative,
  formatTaka,
  formatTime,
} from './format'

describe('formatTaka', () => {
  test('bn', () => expect(formatTaka(1490, 'bn')).toBe('৳১,৪৯০'))
  test('en', () => expect(formatTaka(1490, 'en')).toBe('৳1,490'))
  test('string + fraction', () => expect(formatTaka('3450.50', 'en')).toBe('৳3,450.50'))
  test('lakh grouping', () => expect(formatTaka(150000, 'bn')).toBe('৳১,৫০,০০০'))
})

describe('formatDate', () => {
  test('bn long', () => expect(formatDate('2026-11-09', 'bn')).toBe('৯ নভেম্বর ২০২৬'))
  test('en long', () => expect(formatDate('2026-11-09', 'en')).toBe('9 Nov 2026'))
  test('monthYear', () => {
    expect(formatDate('2026-11-09', 'bn', 'monthYear')).toBe('নভেম্বর ২০২৬')
    expect(formatDate('2026-11-09', 'en', 'monthYear')).toBe('November 2026')
  })
  test('dayMonth', () => {
    expect(formatDate('2026-03-12', 'en', 'dayMonth')).toBe('12 Mar')
    expect(formatDate('2026-03-12', 'bn', 'dayMonth')).toBe('১২ মার্চ')
  })
  test('instant uses Dhaka calendar day', () => {
    // 20:00 UTC on 8 Nov is 02:00 on 9 Nov in Dhaka
    expect(formatDate(new Date('2026-11-08T20:00:00Z'), 'en')).toBe('9 Nov 2026')
    expect(formatDate('2026-11-08T20:00:00Z', 'en')).toBe('9 Nov 2026')
  })
})

describe('time', () => {
  test('clock time en', () => {
    expect(formatClockTime('08:00', 'en')).toBe('8:00 AM')
    expect(formatClockTime('21:30', 'en')).toBe('9:30 PM')
    expect(formatClockTime('00:05', 'en')).toBe('12:05 AM')
    expect(formatClockTime('12:00', 'en')).toBe('12:00 PM')
  })
  test('clock time bn', () => {
    expect(formatClockTime('08:00', 'bn')).toBe('সকাল ৮:০০')
    expect(formatClockTime('14:00', 'bn')).toBe('দুপুর ২:০০')
    expect(formatClockTime('21:00', 'bn')).toBe('রাত ৯:০০')
  })
  test('periods', () => {
    expect(banglaDayPeriod(5)).toBe('ভোর')
    expect(banglaDayPeriod(16)).toBe('বিকাল')
    expect(banglaDayPeriod(19)).toBe('সন্ধ্যা')
    expect(banglaDayPeriod(2)).toBe('রাত')
  })
  test('formatTime in Dhaka', () => {
    expect(formatTime(new Date('2026-11-09T02:00:00Z'), 'en')).toBe('8:00 AM')
  })
})

describe('numbers & relative', () => {
  test('number bn', () => expect(formatNumber(7.8, 'bn')).toBe('৭.৮'))
  test('relative', () => {
    const now = new Date('2026-11-09T10:00:00Z')
    expect(formatRelative(new Date('2026-11-09T08:00:00Z'), now, 'en')).toBe('2 hours ago')
    expect(formatRelative(new Date('2026-11-09T09:59:30Z'), now, 'en')).toBe('now')
    expect(formatRelative(new Date('2026-11-09T09:30:00Z'), now, 'en')).toBe('30 minutes ago')
    expect(formatRelative(new Date('2026-11-07T10:00:00Z'), now, 'en')).toBe('2 days ago')
    expect(formatRelative(new Date('2026-10-01T10:00:00Z'), now, 'en')).toBe('1 Oct 2026')
    expect(formatRelative(new Date('2026-11-09T08:00:00Z'), now, 'bn')).toContain('২')
  })
  test('bytes', () => {
    expect(formatBytes(500 * 1024 * 1024, 'en')).toBe('500 MB')
    expect(formatBytes(1.5 * 1024 * 1024, 'en')).toBe('1.5 MB')
    expect(formatBytes(10 * 1024 * 1024 * 1024, 'en')).toBe('10 GB')
    expect(formatBytes(2048, 'en')).toBe('2 KB')
  })
})
