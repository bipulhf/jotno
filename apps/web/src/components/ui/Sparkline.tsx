/** Tiny trend line for list rows (decorative: the row text carries the value). */
export function Sparkline({ values, className }: { values: number[]; className?: string | undefined }) {
  if (values.length < 2) return null
  const w = 64
  const h = 24
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const span = hi - lo || 1
  const pts = values
    .map((v, i) => `${(i / (values.length - 1)) * (w - 4) + 2},${h - 2 - ((v - lo) / span) * (h - 4)}`)
    .join(' ')
  return (
    <svg aria-hidden width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={className}>
      <polyline points={pts} fill="none" strokeWidth={2} strokeLinejoin="round" className="stroke-primary" />
    </svg>
  )
}
