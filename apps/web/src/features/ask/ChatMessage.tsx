import { toBanglaDigits } from '@jotno/shared/digits'
import { formatDate } from '@jotno/shared/format'
import { splitCitations } from '@jotno/shared/search/citations'
import type { ChatChartDto, ChatCitationDto, LabSeriesDto } from '@jotno/shared/types/chat'
import { useQuery } from '@tanstack/react-query'
import { Info } from 'lucide-react'
import { lazy, type ReactNode, Suspense, useEffect, useRef, useState } from 'react'
import { CitationChip } from '~/components/ui/CitationChip'
import type { RecordKind } from '~/components/ui/RecordCard'
import { Skeleton } from '~/components/ui/Skeleton'
import { useI18n } from '~/i18n/context'
import { api } from '~/lib/api'
import { cn } from '~/lib/cn'

/** The safety line the assistant ends medicine answers with (05 §6.3) — shown as a quiet note. */
const DOCTOR_LINES = [
  'এ বিষয়ে আপনার ডাক্তার বা ফার্মাসিস্টের পরামর্শ নিন।',
  'Please confirm with your doctor or pharmacist.',
  'এ বিষয়ে সবসময় আপনার ডাক্তারের পরামর্শ নিন।',
  'Always consult your doctor about this.',
]

const KINDS = ['prescription', 'test_report', 'bill', 'pharmacy_entry', 'vaccination', 'other'] as const

const LabTrendChart = lazy(() => import('~/components/ui/LabTrendChart').then((m) => ({ default: m.LabTrendChart })))

/** Horizontal scroller with a fade on the edge that still has content (wide answer tables). */
function ScrollFade({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const ref = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const check = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
    check()
    el.addEventListener('scroll', check, { passive: true })
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', check)
      ro.disconnect()
    }
  }, [])
  return (
    <>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a wide table scrolls sideways; keyboard users need to reach it */}
      <div ref={ref} tabIndex={0} className="overflow-x-auto px-1">
        {children}
      </div>
      {more ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-bg to-transparent"
        />
      ) : null}
      {/* a visible cue that the table continues sideways (fade alone is easy to miss) */}
      {more ? <p className="px-1 pt-1 text-sm text-ink-2">{t('ask.tableMore')}</p> : null}
    </>
  )
}

/** **bold** only — answers are plain text with light formatting; nothing is parsed as HTML. */
function inline(text: string, key: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: fixed split of one static string
      <strong key={`${key}-${i}`}>{part.slice(2, -2)}</strong>
    ) : (
      part
    ),
  )
}

function ChartCard({ chart }: { chart: ChatChartDto }) {
  const { locale, t } = useI18n()
  const q = useQuery({
    queryKey: ['lab-series', chart.memberId, chart.test],
    queryFn: () =>
      api.get<LabSeriesDto>(`/chat/lab-series?member=${chart.memberId}&test=${encodeURIComponent(chart.test)}`),
    staleTime: 60_000,
  })
  if (q.isPending) return <Skeleton className="h-48 rounded-card" />
  if (q.isError || !q.data.points.length) return <p className="text-sm text-ink-2">{t('ask.chartUnavailable')}</p>
  return (
    <Suspense fallback={<Skeleton className="h-48 rounded-card" />}>
      <LabTrendChart series={q.data} locale={locale} />
    </Suspense>
  )
}

/** One assistant answer: paragraphs and bullet lists, citation chips where the model cited, charts after. */
export function AssistantMessage({
  content,
  citations,
  charts,
  streaming,
  onOpenRecord,
}: {
  content: string
  citations: ChatCitationDto[]
  charts: ChatChartDto[]
  streaming?: boolean | undefined
  onOpenRecord: (c: ChatCitationDto) => void
}) {
  const { t, locale } = useI18n()
  const byN = new Map(citations.map((c) => [c.n, c]))
  const chip = (n: number, key: string) => {
    const c = byN.get(n)
    if (!c) return null
    const kind: RecordKind = (KINDS as readonly string[]).includes(c.recordType)
      ? (c.recordType as RecordKind)
      : 'other'
    // the icon already shows the type; name + date tell chips apart
    const label = [
      c.memberName,
      c.recordDate ? formatDate(c.recordDate, locale, 'short') : t(`recordType.${c.recordType}`),
    ]
      .filter(Boolean)
      .join(' · ')
    return <CitationChip key={key} kind={kind} label={`${num(n)}. ${label}`} onOpen={() => onOpenRecord(c)} />
  }
  const num = (n: number) => (locale === 'bn' ? toBanglaDigits(n) : String(n))
  const marker = (n: number, key: string) =>
    byN.has(n) ? (
      <sup key={key} className="ml-0.5 text-xs font-semibold text-primary">
        [{num(n)}]
      </sup>
    ) : null
  const blocks = content.split(/\n{2,}/)
  // a source gets its chip where it is first cited; later mentions keep just the [n]
  const shown = new Set<number>()
  return (
    <div className="max-w-[680px] space-y-3 text-ink">
      {blocks.map((block, bi) => {
        // sources cited in this paragraph: small numbers inline, tappable chips at the paragraph end (02 §6.7)
        const ns = [...new Set([...block.matchAll(/\{\{c:(\d+)\}\}/g)].map((m) => Number(m[1])))].filter(
          (n) => byN.has(n) && !shown.has(n),
        )
        for (const n of ns) shown.add(n)
        const note = DOCTOR_LINES.includes(block.trim())
        const body = (() => {
          const lines = block.split('\n')
          const isList = lines.every((l) => /^\s*([-•*]|\d+\.)\s+/.test(l))
          const isTable = lines.length >= 2 && lines.every((l) => l.trim().startsWith('|'))
          const renderLine = (line: string, key: string): ReactNode[] =>
            splitCitations(line).flatMap((p, i): ReactNode[] =>
              p.kind === 'text' ? inline(p.text, `${key}-${i}`) : [marker(p.n, `${key}-c${i}`)],
            )
          if (isTable) {
            const rows = lines
              .filter((l) => !/^\s*\|?\s*:?-{2,}/.test(l))
              .map((l) =>
                l
                  .trim()
                  .replace(/^\||\|$/g, '')
                  .split('|')
                  .map((c) => c.trim()),
              )
            const [head, ...body] = rows
            return (
              <section
                // biome-ignore lint/suspicious/noArrayIndexKey: blocks of one message never reorder
                key={bi}
                aria-label={t('ask.table')}
                className="relative -mx-1"
              >
                <ScrollFade>
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr>
                        {(head ?? []).map((c, ci) => (
                          <th
                            // biome-ignore lint/suspicious/noArrayIndexKey: table cells of a static block
                            key={ci}
                            className="min-w-24 border-b border-line-strong/60 px-2 py-1.5 text-left align-bottom font-semibold"
                          >
                            {renderLine(c, `${bi}-h${ci}`)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {body.map((r, ri) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: as above
                        <tr key={ri} className="border-b border-line">
                          {r.map((c, ci) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: as above
                            <td key={ci} className="px-2 py-1.5 align-top tabular">
                              {renderLine(c, `${bi}-${ri}-${ci}`)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ScrollFade>
              </section>
            )
          }
          return isList ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: blocks of one message never reorder
            <ul key={bi} className="list-disc space-y-1 pl-5">
              {lines.map((l, li) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: as above
                <li key={li}>{renderLine(l.replace(/^\s*([-•*]|\d+\.)\s+/, ''), `${bi}-${li}`)}</li>
              ))}
            </ul>
          ) : (
            <p
              // biome-ignore lint/suspicious/noArrayIndexKey: blocks of one message never reorder
              key={bi}
              className={note ? 'flex items-start gap-1.5 text-sm text-ink-2' : 'leading-relaxed whitespace-pre-line'}
            >
              {note ? <Info size={16} aria-hidden className="mt-0.5 shrink-0" /> : null}
              <span>{renderLine(block, String(bi))}</span>
            </p>
          )
        })()
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: blocks of one message never reorder
          <div key={bi} className="space-y-2">
            {body}
            {ns.length ? <div className="flex flex-wrap gap-2">{ns.map((n) => chip(n, `${bi}-chip-${n}`))}</div> : null}
          </div>
        )
      })}
      {streaming ? (
        <span aria-hidden className={cn('inline-block h-4 w-2 animate-pulse rounded-sm bg-primary/60')} />
      ) : null}
      {charts.map((c) => (
        <ChartCard key={c.chartId} chart={c} />
      ))}
    </div>
  )
}
