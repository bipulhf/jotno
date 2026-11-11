import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'

export function QuotaMeter({
  used,
  limit,
  label,
  valueLabel,
  lifetime = false,
  className,
}: {
  used: number
  limit: number
  label: string
  valueLabel?: string | undefined
  /** A once-for-life allowance: "3 of 7 in total" instead of "this month". */
  lifetime?: boolean | undefined
  className?: string | undefined
}) {
  const t = useT()
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0
  const tone = pct >= 100 ? 'bg-high' : pct >= 80 ? 'bg-amber' : 'bg-primary'
  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="font-medium text-ink">{label}</span>
        <span className="tabular text-ink-2">
          {valueLabel ?? t(lifetime ? 'quota.usedOfTotal' : 'quota.usedOf', { used, limit })}
        </span>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: styled meter; native <meter> can't be themed consistently */}
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={used}
        className="h-2 overflow-hidden rounded-full bg-line-strong/35"
      >
        {/* any use at all shows a visible sliver */}
        <div className={cn('h-full rounded-full', tone)} style={{ width: used > 0 ? `max(${pct}%, 6px)` : '0%' }} />
      </div>
    </div>
  )
}
