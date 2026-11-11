import { cn } from '~/lib/cn'

/**
 * Tiny trend line, decorative (the text beside it carries the value). `line` is the plain stroke used in list
 * rows; `area` adds a soft fill and a dot on the latest point, for stat tiles.
 */
export function Sparkline({
  values,
  className,
  variant = 'line',
}: {
  values: number[]
  className?: string | undefined
  variant?: 'line' | 'area'
}) {
  if (values.length < 2) return null
  const w = 64
  const h = 24
  const pad = variant === 'area' ? 2.5 : 2
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const coords = values.map((v, i) => ({
    x: pad + (i / (values.length - 1)) * (w - pad * 2),
    y: h - pad - ((v - min) / span) * (h - pad * 2),
  }))
  const pts = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const first = coords[0]!
  const last = coords[coords.length - 1]!
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className={cn('text-primary', className)}>
      {variant === 'area' ? (
        <polygon
          points={`${first.x.toFixed(1)},${h - 1} ${pts} ${last.x.toFixed(1)},${h - 1}`}
          fill="currentColor"
          fillOpacity={0.14}
        />
      ) : null}
      <polyline
        points={pts}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap={variant === 'area' ? 'round' : undefined}
        strokeLinejoin="round"
      />
      {variant === 'area' ? <circle cx={last.x} cy={last.y} r={2.25} fill="currentColor" /> : null}
    </svg>
  )
}
