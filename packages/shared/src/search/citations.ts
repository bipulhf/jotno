/**
 * Citations protocol (05 §6.2): the model writes `[[rec:<id>]]` after a sentence. Ids not returned by
 * a tool in this turn are dropped; valid ones become `{{c:n}}` placeholders numbered by first use.
 * Works on a stream: text that could be the start of a marker is held back until it completes.
 */
export class CitationStream {
  private buf = ''
  private readonly order = new Map<string, number>()
  constructor(private readonly isAllowed: (recordId: string) => boolean) {}

  /** Feed a delta; returns text safe to show now and citations first seen in it. */
  push(delta: string): { text: string; cited: { n: number; recordId: string }[] } {
    this.buf += delta
    const cut = this.safeCut()
    const ready = this.buf.slice(0, cut)
    this.buf = this.buf.slice(cut)
    return this.replace(ready)
  }

  /** End of stream: flush everything (an unfinished marker is dropped). */
  finish(): { text: string; cited: { n: number; recordId: string }[] } {
    const rest = this.buf.replace(/\[\[[^\]]*$/, '')
    this.buf = ''
    return this.replace(rest)
  }

  /** Every citation in first-use order. */
  get all(): { n: number; recordId: string }[] {
    return [...this.order.entries()].map(([recordId, n]) => ({ n, recordId }))
  }

  private safeCut(): number {
    const open = this.buf.lastIndexOf('[[')
    if (open !== -1 && !this.buf.slice(open).includes(']]')) return open
    if (this.buf.endsWith('[')) return this.buf.length - 1
    return this.buf.length
  }

  private replace(text: string) {
    const cited: { n: number; recordId: string }[] = []
    const out = text.replace(/\[\[rec:([0-9a-fA-F-]{36})\]\]/g, (_m, id: string) => {
      const recordId = id.toLowerCase()
      if (!this.isAllowed(recordId)) return ''
      let n = this.order.get(recordId)
      if (n === undefined) {
        n = this.order.size + 1
        this.order.set(recordId, n)
        cited.push({ n, recordId })
      }
      return `{{c:${n}}}`
    })
    // any other [[…]] the model invented is removed
    return { text: out.replace(/\[\[[^\]]*\]\]/g, ''), cited }
  }
}

/** Split stored answer text into text and citation parts for rendering. */
export function splitCitations(text: string): ({ kind: 'text'; text: string } | { kind: 'cite'; n: number })[] {
  const parts: ({ kind: 'text'; text: string } | { kind: 'cite'; n: number })[] = []
  let last = 0
  for (const m of text.matchAll(/\{\{c:(\d+)\}\}/g)) {
    if (m.index > last) parts.push({ kind: 'text', text: text.slice(last, m.index) })
    parts.push({ kind: 'cite', n: Number(m[1]) })
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push({ kind: 'text', text: text.slice(last) })
  return parts
}
