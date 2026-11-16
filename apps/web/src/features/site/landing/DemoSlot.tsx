import { type ComponentType, useEffect, useRef, useState } from 'react'
import { cn } from '~/lib/cn'

let settled: Promise<void> | null = null

/**
 * Resolves at the visitor's first pointer move, touch, scroll or key, or a few seconds after the page has
 * loaded and gone idle, whichever comes first, so the demos never compete with the page becoming usable.
 */
function pageSettled(): Promise<void> {
  settled ??= new Promise<void>((resolve) => {
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const
    const done = () => {
      for (const e of events) window.removeEventListener(e, done)
      resolve()
    }
    for (const e of events) window.addEventListener(e, done, { once: true, passive: true })
    // without any sign of the visitor, wait well past start-up (hydration, first input) before animating
    const later = () => setTimeout(done, 6000)
    const whenIdle = () => {
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(later, { timeout: 2500 })
      else setTimeout(done, 7000)
    }
    if (document.readyState === 'complete') whenIdle()
    else window.addEventListener('load', whenIdle, { once: true })
  })
  return settled
}

/**
 * Holds the space of a landing demo and loads it once the page has settled and the slot is near the
 * screen, so the demos and the stage kit stay out of the first paint and off the busy start-up.
 * `className` reserves the demo's height at each container width (an aspect ratio capped at the design
 * height), so nothing moves when it arrives. The demos are illustrations: inert and hidden from assistive
 * tech, the copy beside them says the same thing.
 */
export function DemoSlot({
  load,
  className,
  eager = false,
}: {
  load: () => Promise<{ default: ComponentType }>
  className: string
  /** Above the fold (the hero): download at once and show as soon as the page has loaded. */
  eager?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [Demo, setDemo] = useState<ComponentType | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let live = true
    if (eager) {
      void load().then((m) => {
        const show = () => requestAnimationFrame(() => live && setDemo(() => m.default))
        if (document.readyState === 'complete') show()
        else window.addEventListener('load', show, { once: true })
      })
      return () => {
        live = false
      }
    }
    let io: IntersectionObserver | null = null
    void pageSettled().then(() => {
      if (!live) return
      io = new IntersectionObserver(
        ([entry]) => {
          if (!entry?.isIntersecting) return
          io?.disconnect()
          void load().then((m) => {
            if (live) setDemo(() => m.default)
          })
        },
        { rootMargin: '200px 0px' },
      )
      io.observe(el)
    })
    return () => {
      live = false
      io?.disconnect()
    }
  }, [load, eager])
  return (
    <div ref={ref} aria-hidden inert data-autoplay className="@container w-full">
      <div className={cn('relative mx-auto w-full', className)}>
        {Demo ? (
          <div className="animate-fade">
            <Demo />
          </div>
        ) : null}
      </div>
    </div>
  )
}
