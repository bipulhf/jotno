import { addDays } from '../dates'

/** Bangladesh has no DST: Asia/Dhaka is always UTC+06:00. */
const OFFSET_MS = 6 * 60 * 60 * 1000

export type SlotName = 'morning' | 'noon' | 'evening' | 'night'
export type ReminderSlots = Record<SlotName, string>
export const DEFAULT_SLOTS: ReminderSlots = { morning: '08:00', noon: '14:00', evening: '18:00', night: '21:00' }

export type ReminderSchedule =
  | { type: 'slots'; slots: SlotName[]; start: string; end: string | null }
  | { type: 'once'; at: string[] }
  | { type: 'repeat'; every: 'day' | 'week' | 'month'; time: string; start: string; end: string | null }

/** Dhaka wall time → instant. */
export function dhakaInstant(date: string, time: string): Date {
  return new Date(Date.parse(`${date}T${time}:00Z`) - OFFSET_MS)
}
/** Instant → Dhaka calendar date. */
export function dhakaDate(d: Date): string {
  return new Date(d.getTime() + OFFSET_MS).toISOString().slice(0, 10)
}
/** Instant → Dhaka "HH:MM". */
export function dhakaTime(d: Date): string {
  return new Date(d.getTime() + OFFSET_MS).toISOString().slice(11, 16)
}

const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()

function dayTimes(s: ReminderSchedule, day: string, slots: ReminderSlots): string[] {
  if (s.type === 'slots') return s.slots.map((k) => slots[k]).sort()
  if (s.type === 'repeat') {
    if (s.every === 'day') return [s.time]
    const diff = Math.round((Date.parse(day) - Date.parse(s.start)) / 86_400_000)
    if (s.every === 'week') return diff % 7 === 0 ? [s.time] : []
    // monthly: same day of month as the start, or the month's last day when shorter
    const want = Number(s.start.slice(8, 10))
    const y = Number(day.slice(0, 4))
    const m = Number(day.slice(5, 7))
    const dom = Math.min(want, daysInMonth(y, m))
    return Number(day.slice(8, 10)) === dom ? [s.time] : []
  }
  return []
}

/** Occurrences in (from, to], oldest first. Slot times come from the family settings at call time. */
export function occurrences(s: ReminderSchedule, slots: ReminderSlots, from: Date, to: Date): Date[] {
  const inWindow = (d: Date) => d.getTime() > from.getTime() && d.getTime() <= to.getTime()
  if (s.type === 'once')
    return s.at
      .map((a) => new Date(a))
      .filter(inWindow)
      .sort((a, b) => a.getTime() - b.getTime())
  const out: Date[] = []
  let day = dhakaDate(from) > s.start ? dhakaDate(from) : s.start
  const last = s.end && s.end < dhakaDate(to) ? s.end : dhakaDate(to)
  for (let i = 0; day <= last && i < 800; i++, day = addDays(day, 1))
    for (const t of dayTimes(s, day, slots)) {
      const d = dhakaInstant(day, t)
      if (inWindow(d)) out.push(d)
    }
  return out
}

/** Next occurrence strictly after `after` (searches up to ~13 months ahead). */
export function nextOccurrence(s: ReminderSchedule, slots: ReminderSlots, after: Date): Date | null {
  const horizon = new Date(after.getTime() + 400 * 86_400_000)
  return occurrences(s, slots, after, horizon)[0] ?? null
}

/** Medicine course (01 §8): slots from the dose pattern, from the later of record date and today. */
export function medicineSchedule(m: {
  slots: SlotName[]
  startDate: string
  endDate: string | null
  isContinuing: boolean
  today: string
}): ReminderSchedule | null {
  if (!m.slots.length) return null
  const start = m.startDate > m.today ? m.startDate : m.today
  const end = m.isContinuing ? null : m.endDate
  if (end && end < start) return null
  return { type: 'slots', slots: m.slots, start, end }
}

/** Follow-up (01 §8): 09:00 the day before and on the day; vaccine: 09:00 the day before. */
export function followUpSchedule(due: string, now: Date): ReminderSchedule | null {
  const at = [dhakaInstant(addDays(due, -1), '09:00'), dhakaInstant(due, '09:00')].filter((d) => d > now)
  return at.length ? { type: 'once', at: at.map((d) => d.toISOString()) } : null
}
export function vaccineSchedule(due: string, now: Date): ReminderSchedule | null {
  const d = dhakaInstant(addDays(due, -1), '09:00')
  return d > now ? { type: 'once', at: [d.toISOString()] } : null
}
