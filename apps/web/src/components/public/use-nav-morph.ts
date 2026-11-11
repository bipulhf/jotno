import { useEffect, useState } from 'react'

/** Compact after this much scroll, back to full width only near the very top (no flicker in between). */
const COMPACT_AT = 24
const EXPAND_AT = 8

/**
 * Whether the site navigation should be the compact floating bar: true once the page has scrolled, false again at
 * the top. The change itself is CSS transitions on the bar (SiteHeader), so it blends rather than jumps.
 */
export function useNavMorph(): boolean {
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    let frame = 0
    const update = () => {
      const y = window.scrollY
      setCompact((c) => (y > COMPACT_AT ? true : y <= EXPAND_AT ? false : c))
    }
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])
  return compact
}
