/** Per-device conveniences (localStorage, may be unavailable): last Ask mode and recent searches. */
const MODE_KEY = 'jt_ask_mode'
const RECENT_KEY = 'jt_recent_searches'

export type AskMode = 'chat' | 'results'

export function lastMode(): AskMode {
  try {
    return localStorage.getItem(MODE_KEY) === 'results' ? 'results' : 'chat'
  } catch {
    return 'chat'
  }
}
export function saveMode(m: AskMode): void {
  try {
    localStorage.setItem(MODE_KEY, m)
  } catch {}
}

export function recentSearches(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 8) : []
  } catch {
    return []
  }
}
export function rememberSearch(q: string): void {
  const t = q.trim()
  if (t.length < 2) return
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([t, ...recentSearches().filter((x) => x !== t)].slice(0, 8)))
  } catch {}
}
export function clearRecentSearches(): void {
  try {
    localStorage.removeItem(RECENT_KEY)
  } catch {}
}
