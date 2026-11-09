import { clock } from '@jotno/shared/clock'
import { toLocalDate, toLocalTime } from '@jotno/shared/dates'
import { enqueue } from './queue'

/** A periodic task. `slot(now)` returns a stable key for the current period, or null when not due. */
export type ScheduledTask = { name: string; jobType: string; slot: (now: Date) => string | null }

const tasks: ScheduledTask[] = []

export function registerScheduledTask(task: ScheduledTask): void {
  if (!tasks.some((t) => t.name === task.name)) tasks.push(task)
}

export const every = {
  minute: (now: Date) => now.toISOString().slice(0, 16),
  hour: (now: Date) => now.toISOString().slice(0, 13),
  /** Daily at a Dhaka wall time (HH:MM): due once the local time has passed it that day. */
  dailyAt: (hhmm: string) => (now: Date) => (toLocalTime(now) >= hhmm ? `${toLocalDate(now)}@${hhmm}` : null),
}

/** Enqueue every due periodic job once per slot (dedupe key makes this idempotent). */
export async function schedulerTick(now: Date = clock.now()): Promise<number> {
  let n = 0
  for (const t of tasks) {
    const slot = t.slot(now)
    if (!slot) continue
    const id = await enqueue(t.jobType, { slot }, { dedupeKey: `sched:${t.name}:${slot}`, priority: 3 })
    if (id) n++
  }
  return n
}
