/** Calendar helpers. Date-only values are ISO strings `YYYY-MM-DD`; instants are `Date`. */
export const DEFAULT_TZ = 'Asia/Dhaka'

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

export function isIsoDate(s: string): boolean {
  const m = ISO_DATE.exec(s)
  if (!m) return false
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3])
}

/** Calendar date (YYYY-MM-DD) of an instant in a timezone. */
export function toLocalDate(at: Date, timeZone: string = DEFAULT_TZ): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** Local wall time HH:MM of an instant in a timezone. */
export function toLocalTime(at: Date, timeZone: string = DEFAULT_TZ): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00'
  return `${get('hour')}:${get('minute')}`
}

/** Offset in minutes of `timeZone` at instant `at` (e.g. +360 for Asia/Dhaka). */
export function tzOffsetMinutes(at: Date, timeZone: string = DEFAULT_TZ): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(at)
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? '0')
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60000)
}

/** Instant for a local date + HH:MM wall time in a timezone. */
export function zonedDateTime(date: string, time: string, timeZone: string = DEFAULT_TZ): Date {
  const [y, mo, d] = date.split('-').map(Number) as [number, number, number]
  const [h, mi] = time.split(':').map(Number) as [number, number]
  const guess = new Date(Date.UTC(y, mo - 1, d, h, mi))
  const offset = tzOffsetMinutes(guess, timeZone)
  const first = new Date(guess.getTime() - offset * 60000)
  const offset2 = tzOffsetMinutes(first, timeZone)
  return offset2 === offset ? first : new Date(guess.getTime() - offset2 * 60000)
}

export function parseIsoDate(s: string): { y: number; m: number; d: number } {
  const m = ISO_DATE.exec(s)
  if (!m) throw new Error(`Invalid ISO date: ${s}`)
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) }
}

export function addDays(date: string, days: number): string {
  const { y, m, d } = parseIsoDate(date)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

export function addMonths(date: string, months: number): string {
  const { y, m, d } = parseIsoDate(date)
  const target = new Date(Date.UTC(y, m - 1 + months, 1))
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, lastDay))
  return target.toISOString().slice(0, 10)
}

/** Whole days from a to b (b - a). */
export function diffDays(a: string, b: string): number {
  const pa = parseIsoDate(a)
  const pb = parseIsoDate(b)
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86400000)
}

/** Age in whole years on `today` for a date of birth. */
export function ageInYears(dob: string, today: string): number {
  const b = parseIsoDate(dob)
  const t = parseIsoDate(today)
  let age = t.y - b.y
  if (t.m < b.m || (t.m === b.m && t.d < b.d)) age -= 1
  return Math.max(0, age)
}

/** Age in whole months (for babies). */
export function ageInMonths(dob: string, today: string): number {
  const b = parseIsoDate(dob)
  const t = parseIsoDate(today)
  let months = (t.y - b.y) * 12 + (t.m - b.m)
  if (t.d < b.d) months -= 1
  return Math.max(0, months)
}

/** `YYYY-MM` period of an instant in a timezone (usage counters). */
export function monthPeriod(at: Date, timeZone: string = DEFAULT_TZ): string {
  return toLocalDate(at, timeZone).slice(0, 7)
}

/** First instant of the next calendar month in a timezone (when quotas reset). */
export function nextMonthStart(at: Date, timeZone: string = DEFAULT_TZ): Date {
  const local = toLocalDate(at, timeZone)
  const first = `${addMonths(`${local.slice(0, 7)}-01`, 1)}`
  return zonedDateTime(first, '00:00', timeZone)
}
