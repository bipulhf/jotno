import { DEFAULT_TZ, parseIsoDate } from './dates'
import { toBanglaDigits } from './digits'

export type Locale = 'bn' | 'en'

const NUMBER_LOCALE: Record<Locale, string> = { bn: 'bn-BD', en: 'en-IN' }

const MONTHS_BN = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
]
const MONTHS_EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_EN_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export function formatNumber(n: number, locale: Locale, opts: Intl.NumberFormatOptions = {}): string {
  return new Intl.NumberFormat(NUMBER_LOCALE[locale], { maximumFractionDigits: 2, ...opts }).format(n)
}

/** `৳১,৪৯০` / `৳1,490`; shows paisa only when non-zero. */
export function formatTaka(amount: number | string, locale: Locale): string {
  const n = typeof amount === 'string' ? Number(amount) : amount
  const hasFraction = Math.round(n * 100) % 100 !== 0
  return `৳${formatNumber(n, locale, { minimumFractionDigits: hasFraction ? 2 : 0, maximumFractionDigits: 2 })}`
}

type DateInput = Date | string

/** Resolve a date-only string or an instant into calendar parts in the given timezone. */
function calendarParts(value: DateInput, timeZone: string): { y: number; m: number; d: number } {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return parseIsoDate(value)
  const at = typeof value === 'string' ? new Date(value) : value
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(at)
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? '0')
  return { y: get('year'), m: get('month'), d: get('day') }
}

export type DateStyle = 'long' | 'short' | 'monthYear' | 'dayMonth'

/**
 * bn: `৯ নভেম্বর ২০২৬`; en: `9 Nov 2026`. `monthYear` → `নভেম্বর ২০২৬` / `November 2026`.
 */
export function formatDate(value: DateInput, locale: Locale, style: DateStyle = 'long', timeZone = DEFAULT_TZ): string {
  const { y, m, d } = calendarParts(value, timeZone)
  if (locale === 'bn') {
    const month = MONTHS_BN[m - 1] ?? ''
    if (style === 'monthYear') return `${month} ${toBanglaDigits(y)}`
    if (style === 'dayMonth') return `${toBanglaDigits(d)} ${month}`
    return `${toBanglaDigits(d)} ${month} ${toBanglaDigits(y)}`
  }
  if (style === 'monthYear') return `${MONTHS_EN_LONG[m - 1]} ${y}`
  if (style === 'dayMonth') return `${d} ${MONTHS_EN_SHORT[m - 1]}`
  return `${d} ${MONTHS_EN_SHORT[m - 1]} ${y}`
}

/** Bangla day-period word for a 24-h hour. */
export function banglaDayPeriod(hour: number): string {
  if (hour >= 4 && hour < 6) return 'ভোর'
  if (hour >= 6 && hour < 12) return 'সকাল'
  if (hour >= 12 && hour < 15) return 'দুপুর'
  if (hour >= 15 && hour < 18) return 'বিকাল'
  if (hour >= 18 && hour < 20) return 'সন্ধ্যা'
  return 'রাত'
}

/** Format a wall time `HH:MM` → `সকাল ৮:০০` / `8:00 AM`. */
export function formatClockTime(hhmm: string, locale: Locale): string {
  const [hS, mS] = hhmm.split(':')
  const h = Number(hS)
  const mm = (mS ?? '00').padStart(2, '0')
  const h12 = h % 12 === 0 ? 12 : h % 12
  if (locale === 'bn') return `${banglaDayPeriod(h)} ${toBanglaDigits(`${h12}:${mm}`)}`
  return `${h12}:${mm} ${h < 12 ? 'AM' : 'PM'}`
}

export function formatTime(at: Date, locale: Locale, timeZone = DEFAULT_TZ): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00'
  return formatClockTime(`${get('hour')}:${get('minute')}`, locale)
}

/** "2 hours ago" / "২ ঘণ্টা আগে"; falls back to a date after 7 days. */
export function formatRelative(at: Date, now: Date, locale: Locale): string {
  const diffSec = Math.round((at.getTime() - now.getTime()) / 1000)
  const abs = Math.abs(diffSec)
  const rtf = new Intl.RelativeTimeFormat(locale === 'bn' ? 'bn-BD' : 'en', { numeric: 'auto' })
  if (abs < 60) return rtf.format(0, 'second')
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour')
  if (abs < 7 * 86400) return rtf.format(Math.round(diffSec / 86400), 'day')
  return formatDate(at, locale)
}

/** Format a byte count for storage meters (MB/GB). */
export function formatBytes(bytes: number, locale: Locale): string {
  const mb = bytes / (1024 * 1024)
  if (mb >= 1024) return `${formatNumber(mb / 1024, locale, { maximumFractionDigits: 1 })} GB`
  if (mb >= 1) return `${formatNumber(mb, locale, { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`
  return `${formatNumber(Math.max(1, Math.round(bytes / 1024)), locale)} KB`
}
