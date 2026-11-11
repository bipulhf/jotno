import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'

/** Compact after this much scroll, back to full width only near the very top (no flicker in between). */
const COMPACT_AT = 24
const EXPAND_AT = 8

/** The morph's timing from the design tokens (`--jt-dur-morph`, `--jt-ease-glide`). */
function timing(): { duration: number; easing: string } {
  const s = getComputedStyle(document.documentElement)
  return {
    duration: Number.parseFloat(s.getPropertyValue('--jt-dur-morph')) || 400,
    easing: s.getPropertyValue('--jt-ease-glide').trim() || 'cubic-bezier(0.23, 1, 0.32, 1)',
  }
}

type Box = { left: number; top: number; width: number; height: number; opacity: number }

const measure = (el: Element): Box => {
  const r = el.getBoundingClientRect()
  return { left: r.left, top: r.top, width: r.width, height: r.height, opacity: Number(getComputedStyle(el).opacity) }
}
const parts = (nav: HTMLElement | null) => [...(nav?.querySelectorAll<HTMLElement>('[data-morph]') ?? [])]

/**
 * Site navigation that turns from a full-width bar into a centred floating pill once the page scrolls, and back at
 * the top. The change itself is CSS (`data-state` on the nav); every `[data-morph]` part then glides from where it
 * was to where it is now (FLIP), the `surface` part also scaling, so the bar seems to shrink rather than jump.
 * Nothing moves with reduced motion or in a hidden tab.
 */
export function useNavMorph(nav: RefObject<HTMLElement | null>): boolean {
  const [compact, setCompact] = useState(false)
  const current = useRef(false)
  const before = useRef<Map<Element, Box> | null>(null)
  const running = useRef<Animation[]>([])

  useEffect(() => {
    let frame = 0
    const update = (animate: boolean) => {
      const y = window.scrollY
      const next = y > COMPACT_AT ? true : y <= EXPAND_AT ? false : current.current
      if (next === current.current) return
      // where every part is on screen right now, mid-animation included
      if (animate) before.current = new Map(parts(nav.current).map((el) => [el, measure(el)]))
      current.current = next
      setCompact(next)
    }
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => update(true))
    }
    // a page opened part-way down starts compact, without animating
    update(false)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [nav])

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs after each change of `compact`, once the new layout is in
  useLayoutEffect(() => {
    const first = before.current
    before.current = null
    for (const a of running.current) a.cancel()
    running.current = []
    if (!first || document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const { duration, easing } = timing()
    for (const el of parts(nav.current)) {
      const from = first.get(el)
      if (!from || !('animate' in el)) continue
      const to = measure(el)
      if (!to.width || !to.height) continue
      const scale = el.dataset.morph === 'surface' ? ` scale(${from.width / to.width}, ${from.height / to.height})` : ''
      const a = el.animate(
        [
          { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)${scale}`, opacity: from.opacity },
          { transform: 'none', opacity: to.opacity },
        ],
        { duration, easing },
      )
      running.current.push(a)
    }
  }, [compact])

  return compact
}
