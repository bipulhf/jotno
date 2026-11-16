import type { ReactNode } from 'react'
import { cn } from '~/lib/cn'

export type Column<T> = {
  key: string
  label: string
  cell: (row: T) => ReactNode
  className?: string
  /** `end` right-aligns the column (numbers, money, sizes) so digits line up. */
  align?: 'start' | 'end'
}

/**
 * Admin lists (02 §6.17): a real table from 1024 px (beside the nav); below that each row is a card with the
 * first column as its title and the rest as label · value pairs, so the panel works on a phone.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  caption,
  actions,
  empty,
}: {
  rows: T[]
  columns: Column<T>[]
  rowKey: (r: T) => string
  caption: string
  actions?: ((r: T) => ReactNode) | undefined
  empty: string
}) {
  if (!rows.length)
    return (
      <p className="rounded-card border border-dashed border-line-strong/40 bg-surface px-4 py-6 text-center text-ink-2">
        {empty}
      </p>
    )
  const [head, ...rest] = columns
  return (
    <>
      <ul className="space-y-2.5 md:grid md:grid-cols-2 md:gap-3 md:space-y-0 lg:hidden" aria-label={caption}>
        {rows.map((r) => (
          <li key={rowKey(r)} className="rounded-card border border-line bg-surface p-4 shadow-soft">
            {head ? <div className="font-semibold break-words">{head.cell(r)}</div> : null}
            <dl className="mt-2.5 grid grid-cols-[minmax(5.5rem,auto)_1fr] gap-x-3 gap-y-2 text-sm">
              {rest.map((c) => (
                <div key={c.key} className="contents">
                  <dt className="text-ink-2">{c.label}</dt>
                  <dd className="min-w-0 break-words tabular">{c.cell(r)}</dd>
                </div>
              ))}
            </dl>
            {actions ? (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-line/60 pt-3">{actions(r)}</div>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="admin-table hidden overflow-x-auto rounded-card border border-line bg-surface shadow-soft lg:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line bg-sunken/80 text-left">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    'px-4 py-3 text-xs font-semibold whitespace-nowrap text-ink-2',
                    c.align === 'end' && 'text-right',
                  )}
                >
                  {c.label}
                </th>
              ))}
              {actions ? (
                <th scope="col" className="px-4 py-3">
                  <span className="sr-only">{caption}</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={rowKey(r)} className="border-b border-line transition-colors last:border-0 hover:bg-sunken/60">
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={cn('px-4 py-3 align-middle', c.align === 'end' && 'text-right tabular', c.className)}
                  >
                    {c.cell(r)}
                  </td>
                ))}
                {actions ? (
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    <div className="flex justify-end gap-2">{actions(r)}</div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
