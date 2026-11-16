import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '~/lib/cn'

/**
 * One number on the admin dashboard / analytics page. With `to` the whole tile is a link (hover tint and
 * a chevron say so); `chart` sits under the number (a decorative sparkline — the number carries the value).
 */
export function StatTile({
  label,
  value,
  hint,
  to,
  chart,
  tone = 'plain',
  accent,
}: {
  label: string
  value: string
  hint?: string | undefined
  to?: string | undefined
  chart?: ReactNode
  tone?: 'plain' | 'warning'
  accent?: 'lilac' | 'lime' | 'sun'
}) {
  return (
    <div
      data-accent={tone === 'warning' ? undefined : accent}
      className={cn(
        'admin-stat relative flex min-w-0 flex-col gap-0.5 rounded-card border p-3.5 shadow-soft transition-colors',
        tone === 'warning' ? 'border-amber/40 bg-amber-bg' : 'border-line bg-surface',
        to && 'hover-lift hover:border-primary/50 hover:bg-tint',
      )}
    >
      <dt className="flex items-start gap-1 text-sm text-ink-2">
        {to ? (
          <>
            <Link to={to} className="-my-3 min-w-0 flex-1 py-3 after:absolute after:inset-0 after:rounded-card">
              {label}
            </Link>
            <ChevronRight size={16} aria-hidden className="mt-0.5 shrink-0 text-ink-3" />
          </>
        ) : (
          label
        )}
      </dt>
      <dd className="font-heading text-xl font-semibold break-words tabular md:text-2xl">{value}</dd>
      {hint ? <dd className="text-xs text-ink-2">{hint}</dd> : null}
      {chart ? <dd className="mt-1 text-primary">{chart}</dd> : null}
    </div>
  )
}
