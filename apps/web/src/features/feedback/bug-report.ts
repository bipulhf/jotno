import { useSyncExternalStore } from 'react'

/**
 * "Report a problem" can be opened from anywhere inside the signed-in app (settings, any error box).
 * The app shell registers the sheet; outside it (public pages) nothing is registered and the
 * report links stay hidden.
 */
type Opener = (error: string | null) => void

let opener: Opener | null = null
const listeners = new Set<() => void>()
const notify = () => {
  for (const l of listeners) l()
}

export function registerBugReporter(fn: Opener): () => void {
  opener = fn
  notify()
  return () => {
    if (opener === fn) opener = null
    notify()
  }
}

/** Open the report sheet; `error` is the message the person was looking at, if any. */
export function openBugReport(error: string | null = null): void {
  opener?.(error)
}

export function useBugReportAvailable(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => opener !== null,
    () => false,
  )
}
