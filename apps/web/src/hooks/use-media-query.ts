import { useSyncExternalStore } from 'react'

export function useMediaQuery(query: string, serverValue = false): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', cb)
      return () => mql.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
    () => serverValue,
  )
}

/** ≥ 768 px: tablet layout (nav rail, dialogs instead of sheets). */
export const useIsTablet = () => useMediaQuery('(min-width: 768px)')
/** ≥ 1024 px: desktop layout (sidebar, two panes). */
export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)')
export const useReducedMotion = () => useMediaQuery('(prefers-reduced-motion: reduce)')
