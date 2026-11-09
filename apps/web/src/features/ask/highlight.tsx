import type { ReactNode } from 'react'

/** Wrap query terms in <mark> (case-insensitive). Plain text in, React nodes out — never HTML. */
export function highlight(text: string, terms: string[]): ReactNode {
  const ts = terms.filter((t) => t.length >= 2).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!ts.length) return text
  const re = new RegExp(`(${ts.join('|')})`, 'giu')
  const parts = text.split(re)
  return parts.map((p, i) =>
    i % 2 === 1 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: stable split of a static string
      <mark key={i} className="rounded-sm bg-amber/25 px-0.5 font-semibold text-ink">
        {p}
      </mark>
    ) : (
      p
    ),
  )
}
