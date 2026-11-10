import type { ReactNode } from 'react'

/**
 * The small Markdown subset the doctor summary uses: `##`/`###` headings, paragraphs, `-` lists,
 * pipe tables and **bold**. Builds React elements only — nothing is ever injected as HTML.
 */
export function Markdown({ source, className }: { source: string; className?: string | undefined }) {
  const blocks: ReactNode[] = []
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  let i = 0
  let key = 0
  while (i < lines.length) {
    const line = (lines[i] ?? '').trimEnd()
    if (!line.trim()) {
      i++
      continue
    }
    const h = /^(#{1,3})\s+(.*)$/.exec(line)
    if (h) {
      const text = inline(h[2] ?? '', `h${key}`)
      blocks.push(
        (h[1] ?? '').length <= 2 ? (
          <h2 key={key++} className="mt-5 mb-1.5 font-heading text-md font-semibold first:mt-0">
            {text}
          </h2>
        ) : (
          <h3 key={key++} className="mt-4 mb-1 font-semibold">
            {text}
          </h3>
        ),
      )
      i++
      continue
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i] ?? ''))
        items.push((lines[i++] ?? '').replace(/^\s*[-*]\s+/, ''))
      blocks.push(
        <ul key={key++} className="my-1.5 list-disc space-y-1 pl-5">
          {items.map((it, n) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static parsed list
            <li key={n}>{inline(it, `li${key}-${n}`)}</li>
          ))}
        </ul>,
      )
      continue
    }
    if (line.trim().startsWith('|')) {
      const rows: string[][] = []
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('|')) {
        const cells = (lines[i++] ?? '')
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim())
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells)
      }
      const [head, ...body] = rows
      blocks.push(
        <div key={key++} className="my-2">
          {/* narrow phones: one small card per row so no column is cut off */}
          <ul className="space-y-2 min-[480px]:hidden">
            {body.map((r, rn) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static parsed table
              <li key={rn} className="rounded-input border border-line px-3 py-2 text-sm">
                <p className="font-semibold">{inline(r[0] ?? '', `cd${rn}-0`)}</p>
                {r.slice(1).map((c, n) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: static parsed table
                  <p key={n}>
                    <span className="text-ink-2">{head?.[n + 1] ?? ''}: </span>
                    {inline(c, `cd${rn}-${n + 1}`)}
                  </p>
                ))}
              </li>
            ))}
          </ul>
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a wide table scrolls sideways; keyboard users need to reach it */}
          <div tabIndex={0} className="overflow-x-auto max-[479px]:hidden">
            <table className="w-full border-collapse text-sm">
              {head ? (
                <thead>
                  <tr>
                    {head.map((c, n) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: static parsed table
                      <th key={n} className="border-b border-line-strong px-2 py-1.5 text-left font-semibold">
                        {inline(c, `th${n}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
              ) : null}
              <tbody>
                {body.map((r, rn) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: static parsed table
                  <tr key={rn}>
                    {r.map((c, n) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: static parsed table
                      <td key={n} className="border-b border-line px-2 py-1.5 align-top">
                        {inline(c, `td${rn}-${n}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>,
      )
      continue
    }
    const para: string[] = []
    while (i < lines.length && (lines[i] ?? '').trim() && !/^(#{1,3}\s|\s*[-*]\s|\s*\|)/.test(lines[i] ?? ''))
      para.push((lines[i++] ?? '').trim())
    blocks.push(
      <p key={key++} className="my-1.5">
        {inline(para.join(' '), `p${key}`)}
      </p>,
    )
  }
  return <div className={className}>{blocks}</div>
}

function inline(text: string, k: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, n) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: static split
      <strong key={`${k}-${n}`}>{part.slice(2, -2)}</strong>
    ) : (
      part
    ),
  )
}
