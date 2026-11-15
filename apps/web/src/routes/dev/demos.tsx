import { createFileRoute, notFound } from '@tanstack/react-router'
import { type ComponentType, lazy, Suspense, useEffect, useState } from 'react'

/** The landing demos one at a time, at their slot width, for filming and review (dev builds only). */
const devUiEnabled = import.meta.env.DEV || import.meta.env.VITE_DEV_UI === '1'

const DEMOS: Record<string, { width: number; load: () => Promise<{ default: ComponentType }> }> = {
  scan: { width: 560, load: () => import('~/features/site/landing/demos/ScanDemo') },
  ask: { width: 600, load: () => import('~/features/site/landing/demos/AskDemo') },
  trend: { width: 600, load: () => import('~/features/site/landing/demos/TrendDemo') },
  remind: { width: 600, load: () => import('~/features/site/landing/demos/RemindDemo') },
}
const LAZY = Object.fromEntries(Object.entries(DEMOS).map(([k, v]) => [k, lazy(v.load)]))

export const Route = createFileRoute('/dev/demos')({
  validateSearch: (s: Record<string, unknown>): { d?: string } => (typeof s.d === 'string' ? { d: s.d } : {}),
  beforeLoad: () => {
    if (!devUiEnabled) throw notFound()
  },
  component: DemosPage,
})

function DemosPage() {
  const { d } = Route.useSearch()
  const keys = d && d in DEMOS ? [d] : Object.keys(DEMOS)
  // client only, like the landing's slots: the stages measure their container before drawing
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return null
  return (
    <main className="space-y-16 bg-bg px-4 py-10">
      {keys.map((k) => {
        const Demo = LAZY[k]
        return (
          <section key={k} id={`demo-${k}`} className="mx-auto" style={{ maxWidth: DEMOS[k]?.width }}>
            <Suspense fallback={null}>{Demo ? <Demo /> : null}</Suspense>
          </section>
        )
      })}
    </main>
  )
}
