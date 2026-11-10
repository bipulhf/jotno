import { formatDate, formatNumber, type Locale } from '@jotno/shared/format'
import type { BarDatum } from './charts'

/** Estimated AI cost: dollars, like the AI usage screen. */
export const usd = (v: number, digits = 2) => `$${v.toFixed(digits)}`

export const percent = (v: number, locale: Locale) =>
  formatNumber(v, locale, { style: 'percent', maximumFractionDigits: 0 })

const monthShort = (month: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en', { month: 'short', timeZone: 'UTC' }).format(
    new Date(`${month}-01T00:00:00Z`),
  )

/** Bars for a `YYYY-MM` series. */
export function monthBars<T extends { month: string }>(
  rows: T[],
  locale: Locale,
  value: (r: T) => number,
  extra?: (r: T) => string[],
): BarDatum[] {
  return rows.map((r) => ({
    key: r.month,
    tick: monthShort(r.month, locale),
    label: formatDate(`${r.month}-01`, locale, 'monthYear'),
    value: value(r),
    ...(extra ? { extra: extra(r) } : {}),
  }))
}

/** Bars for a `YYYY-MM-DD` series. */
export function dayBars<T extends { date: string }>(
  rows: T[],
  locale: Locale,
  value: (r: T) => number,
  extra?: (r: T) => string[],
): BarDatum[] {
  return rows.map((r) => ({
    key: r.date,
    tick: formatDate(r.date, locale, 'dayMonth'),
    label: formatDate(r.date, locale),
    value: value(r),
    ...(extra ? { extra: extra(r) } : {}),
  }))
}

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
