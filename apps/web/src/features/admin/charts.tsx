import type { ReactNode } from 'react'
import { useId } from 'react'
import { cn } from '~/lib/cn'

/**
 * Admin analytics charts (CSS, no chart library; loaded lazily). One series per chart, one colour
 * (primary). Each bar shows its value on hover; a visually hidden table carries every number.
 */

export type BarDatum = {
  key: string
  /** Axis tick text (short). */
  tick: string
  /** Full label for the tooltip and the table row. */
  label: string
  value: number
  /** Extra table cells (e.g. families next to users), in the order of `extraHeaders`. */
  extra?: string[]
}

export function BarChart({
  title,
  data,
  format,
  headers,
  extraHeaders = [],
  summary,
  emptyText,
  height = 'h-36',
}: {
  title: string
  data: BarDatum[]
  format: (v: number) => string
  /** Table column headers: [label column, value column]. */
  headers: [string, string]
  extraHeaders?: string[]
  /** Visible headline under the title (total, peak…). */
  summary?: ReactNode
  emptyText: string
  height?: 'h-28' | 'h-36' | 'h-44'
}) {
  const id = useId()
  const max = Math.max(0, ...data.map((d) => d.value))
  // at most ~6 evenly spread tick labels so they never collide on a phone
  const step = Math.max(1, Math.ceil(data.length / 6))
  const showTick = (i: number) => (data.length - 1 - i) % step === 0
  return (
    <figure
      aria-labelledby={`${id}-t`}
      className="min-w-0 space-y-2 overflow-hidden rounded-card border border-line bg-surface p-3.5 shadow-soft"
    >
      <figcaption className="space-y-0.5">
        <span id={`${id}-t`} className="block font-semibold">
          {title}
        </span>
        {summary ? <span className="block text-sm text-ink-2 tabular">{summary}</span> : null}
      </figcaption>
      {max === 0 ? (
        <p className={cn('flex items-center justify-center rounded-input bg-sunken text-sm text-ink-2', height)}>
          {emptyText}
        </p>
      ) : (
        <div aria-hidden>
          <div className={cn('relative flex items-end gap-0.5 border-b border-line-strong/60', height)}>
            <span className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-line" />
            <span className="pointer-events-none absolute top-0 right-0 -translate-y-full pb-0.5 text-xs text-ink-3 tabular">
              {format(max)}
            </span>
            {data.map((d, i) => {
              const tipPos = i === 0 ? 'left-0' : i === data.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2'
              return (
                <div key={d.key} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
                  <div
                    className={cn(
                      'w-full transition-colors',
                      d.value > 0
                        ? 'rounded-t-[4px] bg-primary group-hover:bg-primary-pressed'
                        : 'h-0.5 rounded-sm bg-line',
                    )}
                    style={d.value > 0 ? { height: `${Math.max(3, (d.value / max) * 100)}%` } : undefined}
                  />
                  <span
                    className={cn(
                      'pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-input bg-ink px-2 py-1 text-xs whitespace-nowrap text-surface shadow-float group-hover:block',
                      tipPos,
                    )}
                  >
                    {d.label}: <b className="tabular">{format(d.value)}</b>
                  </span>
                </div>
              )
            })}
          </div>
          <div className="mt-1 flex gap-0.5">
            {data.map((d, i) => (
              <span
                key={d.key}
                // the first and last labels grow inward so they never spill past the card on a phone
                className={cn(
                  'flex min-w-0 flex-1 overflow-visible text-[11px] whitespace-nowrap text-ink-2',
                  i === 0 ? 'justify-start' : i === data.length - 1 ? 'justify-end' : 'justify-center',
                )}
              >
                {showTick(i) ? d.tick : ''}
              </span>
            ))}
          </div>
        </div>
      )}
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">{headers[0]}</th>
            <th scope="col">{headers[1]}</th>
            {extraHeaders.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <th scope="row">{d.label}</th>
              <td>{format(d.value)}</td>
              {(d.extra ?? []).map((x, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed column order
                <td key={i}>{x}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

export type ShareRow = { key: string; label: ReactNode; value: number; display: string }

/**
 * Horizontal proportion bars (families by plan, last-seen buckets, top storage). The label and the
 * value are real text, so the bar itself is decorative.
 */
export function ShareBars({ rows, emptyText }: { rows: ShareRow[]; emptyText: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value))
  if (!rows.length || max === 0) return <p className="text-sm text-ink-2">{emptyText}</p>
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} className="space-y-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 break-words">{r.label}</span>
            <span className="shrink-0 font-semibold tabular">{r.display}</span>
          </div>
          <div aria-hidden className="h-2 overflow-hidden rounded-full bg-sunken">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: r.value > 0 ? `${Math.max(2, (r.value / max) * 100)}%` : '0%' }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
