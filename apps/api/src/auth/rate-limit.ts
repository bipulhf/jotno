import { clock } from '@jotno/shared/clock'
import { sql } from '../db'

/**
 * Sliding-window counters and locks kept in Postgres (`rate_hits`, `rate_locks`): shared by every API process and
 * not lost on a restart. Keys are namespaced strings. Old rows are removed by the hourly cleanup job.
 */
const since = (windowMs: number) => new Date(clock.nowMs() - windowMs).toISOString()

export async function countHits(key: string, windowMs: number): Promise<number> {
  const [r] = await sql()<{ n: number }[]>`
    select count(*)::int as n from rate_hits where key = ${key} and at > ${since(windowMs)}::timestamptz`
  return r?.n ?? 0
}

export async function recordHit(key: string): Promise<void> {
  await sql()`insert into rate_hits (key, at) values (${key}, ${clock.now().toISOString()}::timestamptz)`
}

/** Returns seconds until allowed again, or 0 if allowed. Records the hit when allowed. */
export async function takeToken(key: string, limit: number, windowMs: number): Promise<number> {
  const now = clock.now().toISOString()
  const from = since(windowMs)
  const taken = await sql()`
    insert into rate_hits (key, at)
    select ${key}, ${now}::timestamptz
    where (select count(*) from rate_hits where key = ${key} and at > ${from}::timestamptz) < ${limit}
    returning id`
  if (taken.length > 0) return 0
  const [oldest] = await sql()<{ at: Date }[]>`
    select min(at) as at from rate_hits where key = ${key} and at > ${from}::timestamptz`
  const freeAt = (oldest?.at ? new Date(oldest.at).getTime() : clock.nowMs()) + windowMs
  return Math.max(1, Math.ceil((freeAt - clock.nowMs()) / 1000))
}

export async function lock(key: string, ms: number): Promise<void> {
  const until = new Date(clock.nowMs() + ms).toISOString()
  await sql()`
    insert into rate_locks (key, until) values (${key}, ${until}::timestamptz)
    on conflict (key) do update set until = excluded.until`
}

/** Seconds remaining on a lock, 0 if unlocked. */
export async function lockRemaining(key: string): Promise<number> {
  const [r] = await sql()<{ until: Date }[]>`select until from rate_locks where key = ${key}`
  if (!r) return 0
  const rem = new Date(r.until).getTime() - clock.nowMs()
  return rem <= 0 ? 0 : Math.ceil(rem / 1000)
}

export async function clearKey(key: string): Promise<void> {
  await sql()`delete from rate_hits where key = ${key}`
  await sql()`delete from rate_locks where key = ${key}`
}

export async function clearRateLimits(): Promise<void> {
  await sql()`truncate rate_hits, rate_locks`
}

/** Hourly: forget hits older than the longest window and locks that have ended. */
export async function pruneRateLimits(): Promise<void> {
  await sql()`delete from rate_hits where at < ${since(24 * 3_600_000)}::timestamptz`
  await sql()`delete from rate_locks where until < ${clock.now().toISOString()}::timestamptz`
}

export const LIMITS = {
  loginPerPhoneIp: { limit: 5, windowMs: 15 * 60_000, lockMs: 15 * 60_000 },
  /** Across all networks: slows a distributed guess without letting one network lock the owner out quickly. */
  loginPerPhone: { limit: 30, windowMs: 60 * 60_000, lockMs: 15 * 60_000 },
  loginPerIp: { limit: 20, windowMs: 15 * 60_000 },
  resetPerPhone: { limit: 3, windowMs: 60 * 60_000 },
  resetPerIp: { limit: 10, windowMs: 60 * 60_000 },
  tokenCheckPerIp: { limit: 30, windowMs: 15 * 60_000 },
  passwordCheckPerUser: { limit: 5, windowMs: 15 * 60_000 },
  emailChangePerUser: { limit: 3, windowMs: 60 * 60_000 },
  signupPerIp: { limit: 10, windowMs: 60 * 60_000 },
  smsPerPhone: { limit: 3, windowMs: 60 * 60_000 },
  smsPerIp: { limit: 10, windowMs: 60 * 60_000 },
  chatPerUser: { limit: 30, windowMs: 60_000 },
  uploadsPerUser: { limit: 60, windowMs: 60 * 60_000 },
  pushTestPerUser: { limit: 5, windowMs: 60 * 60_000 },
  contactPerIp: { limit: 5, windowMs: 60 * 60_000 },
  bugReportsPerUser: { limit: 5, windowMs: 60 * 60_000 },
} as const
