import { cn } from '~/lib/cn'

/** Tiny inline trend line for StatTile — pure SVG, no axes, currentColor stroke. */
export function Sparkline({ values, className }: { values: number[]; className?: string | undefined }) {
  if (values.length < 2) return null
  const w = 64
  const h = 24
  const pad = 2.5
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const coords = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (w - pad * 2)
    const y = h - pad - ((v - min) / span) * (h - pad * 2)
    return { x, y }
  })
  const pts = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const first = coords[0]!
  const last = coords[coords.length - 1]!
  const areaPts = `${first.x.toFixed(1)},${(h - 1).toFixed(1)} ${pts} ${last.x.toFixed(1)},${(h - 1).toFixed(1)}`
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className={cn('shrink-0 text-primary', className)}>
      <polygon points={areaPts} fill="currentColor" fillOpacity={0.14} />
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
      <circle cx={last.x} cy={last.y} r={2.25} fill="currentColor" />
    </svg>
  )
}
