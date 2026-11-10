import type { ReactNode } from 'react'

export type Column<T> = { key: string; label: string; cell: (row: T) => ReactNode; className?: string }

/**
 * Admin lists (02 §6.17): a real table from 1024 px (beside the nav); below that each row is a stacked card
 * (label · value pairs), so the panel works on a phone.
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
  if (!rows.length) return <p className="rounded-card border border-line bg-surface p-4 text-ink-2">{empty}</p>
  return (
    <>
      <ul className="space-y-2 lg:hidden" aria-label={caption}>
        {rows.map((r) => (
          <li key={rowKey(r)} className="space-y-1.5 rounded-card border border-line bg-surface p-3">
            {columns.map((c, i) => (
              <div key={c.key} className={i === 0 ? 'font-semibold break-words' : 'flex gap-2 text-sm'}>
                {i === 0 ? (
                  c.cell(r)
                ) : (
                  <>
                    <span className="w-28 shrink-0 text-ink-2">{c.label}</span>
                    <span className="min-w-0 flex-1 break-words">{c.cell(r)}</span>
                  </>
                )}
              </div>
            ))}
            {actions ? <div className="flex flex-wrap gap-2 pt-1">{actions(r)}</div> : null}
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-card border border-line bg-surface lg:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line bg-sunken text-left">
              {columns.map((c) => (
                <th key={c.key} scope="col" className="px-3 py-2 font-semibold">
                  {c.label}
                </th>
              ))}
              {actions ? (
                <th scope="col" className="px-3 py-2">
                  <span className="sr-only">{caption}</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={rowKey(r)} className="border-b border-line last:border-0">
                {columns.map((c) => (
                  <td key={c.key} className={c.className ?? 'px-3 py-2 align-top'}>
                    {c.cell(r)}
                  </td>
                ))}
                {actions ? (
                  <td className="px-3 py-1.5 text-right whitespace-nowrap">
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
