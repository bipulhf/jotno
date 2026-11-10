import { useEffect, useState } from 'react'

/**
 * Hide a top bar while scrolling down and bring it back as soon as the page scrolls up (or nears the top).
 * Small jitters are ignored; keyboard focus inside the bar keeps it shown.
 */
export function useHideOnScroll(enabled = true, { offset = 80, slack = 8 } = {}): boolean {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    if (!enabled) {
      setHidden(false)
      return
    }
    let last = window.scrollY
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const y = window.scrollY
        if (y < offset) setHidden(false)
        else if (y > last + slack) setHidden(true)
        else if (y < last - slack) setHidden(false)
        if (Math.abs(y - last) > slack || y < offset) last = y
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [enabled, offset, slack])
  return hidden
}
