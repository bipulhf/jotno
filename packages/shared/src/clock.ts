/**
 * Single source of time for all server code. Tests move time with `setNow`/`advance`.
 * Never call `new Date()` / `Date.now()` for business logic — use `clock.now()`.
 */
type ClockState = { offsetMs: number; frozenAt: number | null }

const state: ClockState = { offsetMs: 0, frozenAt: null }

export const clock = {
  now(): Date {
    return new Date(this.nowMs())
  },
  nowMs(): number {
    if (state.frozenAt !== null) return state.frozenAt
    return Date.now() + state.offsetMs
  },
  /** Freeze time at `at` (tests). */
  setNow(at: Date | string | number): void {
    state.frozenAt = new Date(at).getTime()
  },
  /** Move time forward (or backward with a negative number). */
  advance(ms: number): void {
    if (state.frozenAt !== null) state.frozenAt += ms
    else state.offsetMs += ms
  },
  reset(): void {
    state.offsetMs = 0
    state.frozenAt = null
  },
  isFake(): boolean {
    return state.frozenAt !== null || state.offsetMs !== 0
  },
}
