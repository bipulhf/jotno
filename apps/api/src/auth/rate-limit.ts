import { clock } from '@jotno/shared/clock'

/** In-memory sliding-window counter (single API process). Keys are namespaced strings. */
const hits = new Map<string, number[]>()
const locks = new Map<string, number>()

function prune(key: string, windowMs: number): number[] {
  const now = clock.nowMs()
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
  hits.set(key, list)
  return list
}

export function countHits(key: string, windowMs: number): number {
  return prune(key, windowMs).length
}

export function recordHit(key: string): void {
  const list = hits.get(key) ?? []
  list.push(clock.nowMs())
  hits.set(key, list)
}

/** Returns seconds until allowed again, or 0 if allowed. Records the hit when allowed. */
export function takeToken(key: string, limit: number, windowMs: number): number {
  const list = prune(key, windowMs)
  if (list.length >= limit) {
    const oldest = list[0] ?? clock.nowMs()
    return Math.max(1, Math.ceil((oldest + windowMs - clock.nowMs()) / 1000))
  }
  recordHit(key)
  return 0
}

export function lock(key: string, ms: number): void {
  locks.set(key, clock.nowMs() + ms)
}

/** Seconds remaining on a lock, 0 if unlocked. */
export function lockRemaining(key: string): number {
  const until = locks.get(key)
  if (!until) return 0
  const rem = until - clock.nowMs()
  if (rem <= 0) {
    locks.delete(key)
    return 0
  }
  return Math.ceil(rem / 1000)
}

export function clearKey(key: string): void {
  hits.delete(key)
  locks.delete(key)
}

export function clearRateLimits(): void {
  hits.clear()
  locks.clear()
}

export const LIMITS = {
  loginPerPhone: { limit: 5, windowMs: 15 * 60_000, lockMs: 15 * 60_000 },
  loginPerIp: { limit: 20, windowMs: 15 * 60_000 },
  resetPerPhone: { limit: 3, windowMs: 60 * 60_000 },
  signupPerIp: { limit: 10, windowMs: 60 * 60_000 },
  chatPerUser: { limit: 30, windowMs: 60_000 },
  uploadsPerUser: { limit: 60, windowMs: 60 * 60_000 },
  contactPerIp: { limit: 5, windowMs: 60 * 60_000 },
  bugReportsPerUser: { limit: 5, windowMs: 60 * 60_000 },
} as const
