import { addDays, toLocalDate } from '@jotno/shared/dates'
import { localizeDigits } from '@jotno/shared/digits'
import { formatDate, formatNumber } from '@jotno/shared/format'
import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ChartSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Card } from '~/components/ui/Card'
import { ChoiceChip } from '~/components/ui/Chip'
import { ErrorState } from '~/components/ui/ErrorState'
import { FlagPill } from '~/components/ui/FlagPill'
import { PageContainer } from '~/components/ui/PageContainer'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { Skeleton } from '~/components/ui/Skeleton'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { useMember } from '~/lib/queries'
import { labTestLabel } from '../records/record-display'
import { useLabSeries } from './queries'

const LabTrendChart = lazy(() => import('~/components/ui/LabTrendChart').then((m) => ({ default: m.LabTrendChart })))
const PRESETS = ['6m', '1y', '3y', 'all'] as const
type Preset = (typeof PRESETS)[number]
type Flag = 'high' | 'low' | 'normal' | 'abnormal' | 'unknown'

function fromFor(p: Preset): string | undefined {
  const today = toLocalDate(new Date())
  if (p === '6m') return addDays(today, -183)
  if (p === '1y') return addDays(today, -365)
  if (p === '3y') return addDays(today, -3 * 365)
  return undefined
}

/** Lab trend (02 §6.10): latest value, chart with the report's range, presets, table toggle, tap → report. */
export function LabTrendPage({ memberId, testKey }: { memberId: string; testKey: string }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const member = useMember(memberId)
  const [preset, setPreset] = useState<Preset>('all')
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const [picked, setPicked] = useState<string | null>(null)
  const q = useLabSeries(memberId, testKey, fromFor(preset))
  const s = q.data
  const pts = s?.points ?? []
  const last = pts[pts.length - 1]
  const point = pts.find((p) => `${p.recordId}|${p.date}` === picked) ?? null
  // the value as reported when it wasn't converted ("7.0", not "7"); converted values are formatted
  const shown = (p: {
    value: number | null
    valueText: string
    unit: string | null
    unitRaw?: string | null | undefined
  }) => (p.unitRaw === p.unit || p.value === null ? localizeDigits(p.valueText, locale) : formatNumber(p.value, locale))
  const name = s ? labTestLabel(s.test.nameBn ? { en: s.test.name, bn: s.test.nameBn } : null, s.test.name, locale) : ''
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (picked) card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [picked])
  return (
    <>
      <AppBar
        title={name || t('health.tests.title')}
        onBack={() =>
          router.history.length > 1
            ? router.history.back()
            : void navigate({ to: '/app/family/$memberId', params: { memberId }, search: { tab: 'tests' } })
        }
      />
      <PageContainer className="space-y-4">
        {q.isPending ? (
          <ChartSkeleton />
        ) : q.isError || !s ? (
          <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
        ) : (
          <>
            {last ? (
              <section className="space-y-1" aria-label={t('health.tests.latest')}>
                <p className="text-sm text-ink-2">
                  {member.data?.name} · {t('health.tests.latest')}
                </p>
                <p className="flex flex-wrap items-baseline gap-2">
                  <span className="tabular font-heading text-3xl font-semibold">{shown(last)}</span>
                  <span className="text-ink-2">{last.unit ?? ''}</span>
                  {last.flag !== 'unknown' && last.flag !== 'normal' ? <FlagPill flag={last.flag as Flag} /> : null}
                </p>
                <p className="text-sm text-ink-2">
                  {formatDate(last.date, locale)}
                  {last.facility ? ` · ${last.facility}` : ''}
                </p>
                <p>
                  <Link
                    to="/app/records/$recordId"
                    params={{ recordId: last.recordId }}
                    className="inline-flex min-h-11 items-center font-semibold whitespace-nowrap text-primary underline"
                  >
                    {t('health.tests.openReport')}
                  </Link>
                </p>
              </section>
            ) : null}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <fieldset className="-mx-4 flex min-w-0 gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:-mx-6 md:px-6 lg:mx-0 lg:flex-wrap lg:px-0">
                <legend className="sr-only">{t('health.tests.range')}</legend>
                {PRESETS.map((p) => (
                  <ChoiceChip key={p} selected={preset === p} onClick={() => setPreset(p)}>
                    {t(`health.tests.preset.${p}`)}
                  </ChoiceChip>
                ))}
              </fieldset>
              <SegmentedControl
                label={t('health.tests.view')}
                className="lg:w-[280px] lg:shrink-0"
                value={view}
                onChange={setView}
                segments={[
                  { value: 'chart', label: t('health.tests.chart') },
                  { value: 'table', label: t('health.tests.table') },
                ]}
              />
            </div>
            {!pts.length ? (
              <p className="py-6 text-center text-ink-2">{t('health.tests.noneInRange')}</p>
            ) : view === 'chart' ? (
              <Suspense fallback={<Skeleton className="h-60 rounded-card" />}>
                <LabTrendChart
                  series={{ ...s, test: { ...s.test, name } }}
                  locale={locale}
                  height={240}
                  selected={picked}
                  onPoint={(p) => setPicked(`${p.recordId}|${p.date}`)}
                />
              </Suspense>
            ) : (
              <div className="overflow-hidden rounded-card border border-line bg-surface">
                <table className="w-full text-left">
                  <caption className="sr-only">{s.test.name}</caption>
                  <thead className="bg-sunken text-sm text-ink-2">
                    <tr>
                      <th scope="col" className="px-3 py-2.5 font-semibold">
                        {t('records.date')}
                      </th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">
                        {t('records.test.value')}
                      </th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">
                        <span className="sr-only">{t('health.tests.flag')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {[...pts].reverse().map((p) => (
                      <tr key={`${p.recordId}-${p.date}`}>
                        <td className="px-3 py-1">
                          <Link
                            to="/app/records/$recordId"
                            params={{ recordId: p.recordId }}
                            className="inline-flex min-h-11 items-center font-medium text-primary underline"
                          >
                            {formatDate(p.date, locale)}
                          </Link>
                        </td>
                        <td className="tabular px-3 py-1">
                          {shown(p)} {p.unit ?? ''}
                        </td>
                        <td className="px-3 py-1">
                          {p.flag !== 'unknown' && p.flag !== 'normal' ? <FlagPill flag={p.flag as Flag} /> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {point && view === 'chart' ? (
              <Card ref={card} className="mb-24 flex scroll-mb-28 items-center gap-3 p-4 md:mb-0" role="status">
                <div className="min-w-0 flex-1">
                  <p className="tabular font-semibold">
                    {shown(point)} {point.unit ?? ''}
                  </p>
                  <p className="text-sm text-ink-2">
                    {formatDate(point.date, locale)}
                    {point.facility ? ` · ${point.facility}` : ''}
                  </p>
                </div>
                <Link
                  to="/app/records/$recordId"
                  params={{ recordId: point.recordId }}
                  className="press inline-flex min-h-11 items-center rounded-input bg-primary px-4 font-semibold text-on-primary"
                >
                  {t('health.tests.openReport')}
                </Link>
              </Card>
            ) : null}
          </>
        )}
      </PageContainer>
    </>
  )
}
