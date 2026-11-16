import { addDays, toLocalDate } from '@jotno/shared/dates'
import { formatDate, formatTaka } from '@jotno/shared/format'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Wallet } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { SpendingSkeleton } from '~/components/skeletons/AppSkeletons'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { ChoiceChip } from '~/components/ui/Chip'
import { DateField } from '~/components/ui/DateField'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { MonthBars } from '~/components/ui/MonthBars'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { useSpending } from './queries'

const PERIODS = ['year', '12m', 'month', 'custom'] as const
type Period = (typeof PERIODS)[number]

function rangeOf(p: Period, from: string, to: string): { from?: string; to?: string } {
  const today = toLocalDate(new Date())
  if (p === 'year') return { from: `${today.slice(0, 4)}-01-01`, to: today }
  if (p === 'month') return { from: `${today.slice(0, 7)}-01`, to: today }
  if (p === '12m') return { from: `${addDays(today, -334).slice(0, 7)}-01`, to: today }
  return { ...(from ? { from } : {}), ...(to ? { to } : {}) }
}

function Breakdown({ title, rows }: { title: string; rows: { key: string; label: React.ReactNode; total: number }[] }) {
  const { locale } = useI18n()
  if (!rows.length) return null
  const max = Math.max(1, ...rows.map((r) => r.total))
  return (
    <section className="space-y-2">
      <h2 className="text-md font-semibold">{title}</h2>
      <ul className="space-y-2 rounded-card border border-line bg-surface p-4">
        {rows.map((r) => (
          <li key={r.key} className="space-y-1">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate">{r.label}</span>
              <span className="tabular shrink-0 font-semibold">{formatTaka(r.total, locale)}</span>
            </div>
            <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-sunken">
              <div className="h-full rounded-full bg-primary/70" style={{ width: `${(r.total / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Spending (01 §7.3): totals, month bars, breakdowns, claimable-but-not-claimed. Family-wide or one member. */
export function SpendingView({ memberId }: { memberId?: string | undefined }) {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const [period, setPeriod] = useState<Period>('year')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [claimOnly, setClaimOnly] = useState(false)
  const q = useSpending({ ...rangeOf(period, from, to), ...(memberId ? { members: [memberId] } : {}) })
  const markClaimed = async (recordId: string) => {
    try {
      await api.patch(`/records/${recordId}`, { claimStatus: 'claimed' })
      await qc.invalidateQueries({ queryKey: ['health', 'spending'] })
      toast.success(t('health.spend.markedClaimed'))
    } catch (e) {
      toast.error(errorMessage(e, t))
    }
  }
  return (
    <div className="space-y-5">
      <fieldset className="-mx-4 flex min-w-0 gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:-mx-6 md:px-6 lg:mx-0 lg:flex-wrap lg:px-0">
        <legend className="sr-only">{t('health.spend.period')}</legend>
        {PERIODS.map((p) => (
          <ChoiceChip key={p} selected={period === p} onClick={() => setPeriod(p)}>
            {t(`health.spend.periods.${p}`)}
          </ChoiceChip>
        ))}
      </fieldset>
      {period === 'custom' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <DateField label={t('ask.from')} value={from} onChange={(v) => setFrom(v ?? '')} />
          <DateField label={t('ask.to')} value={to} onChange={(v) => setTo(v ?? '')} />
        </div>
      ) : null}
      {q.isPending ? (
        <SpendingSkeleton />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <Card className="space-y-4 p-4">
            <div>
              <p className="text-sm text-ink-2">{t('health.spend.total')}</p>
              <p className="tabular font-heading text-3xl font-semibold">{formatTaka(q.data.total, locale)}</p>
              <p className="text-sm text-ink-2">
                {formatDate(q.data.from, locale)} – {formatDate(q.data.to, locale)}
              </p>
            </div>
            <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
              {period !== 'month' ? (
                <div>
                  <dt className="text-ink-2">{t('health.spend.thisMonth')}</dt>
                  <dd className="tabular font-semibold">{formatTaka(q.data.thisMonth, locale)}</dd>
                </div>
              ) : null}
              {period !== 'year' ? (
                <div>
                  <dt className="text-ink-2">{t('health.spend.thisYear')}</dt>
                  <dd className="tabular font-semibold">{formatTaka(q.data.thisYear, locale)}</dd>
                </div>
              ) : null}
            </dl>
            {q.data.byMonth.length > 1 ? <MonthBars data={q.data.byMonth} locale={locale} /> : null}
          </Card>
          {q.data.total === 0 && !q.data.claimable.bills.length ? (
            <EmptyState
              icon={<Wallet size={28} aria-hidden />}
              title={t('health.spend.emptyTitle')}
              body={t('health.spend.emptyBody')}
            />
          ) : null}
          <section className="space-y-2">
            <ChoiceChip selected={claimOnly} onClick={() => setClaimOnly((x) => !x)}>
              {t('health.spend.claimable', { amount: formatTaka(q.data.claimable.total, locale) })}
            </ChoiceChip>
            {claimOnly ? (
              q.data.claimable.bills.length ? (
                <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
                  {q.data.claimable.bills.map((b) => (
                    <li key={b.recordId} className="flex flex-wrap items-center gap-3 p-4">
                      <Link to="/app/records/$recordId" params={{ recordId: b.recordId }} className="min-w-0 flex-1">
                        <span className="block font-semibold">{b.title || t('recordType.bill')}</span>
                        <span className="block text-sm text-ink-2">
                          {b.memberName}
                          {b.date ? ` · ${formatDate(b.date, locale)}` : ''}
                        </span>
                      </Link>
                      <span className="tabular font-semibold">{formatTaka(b.amount, locale)}</span>
                      <Button variant="secondary" size="sm" onClick={() => void markClaimed(b.recordId)}>
                        {t('health.spend.markClaimed')}
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-2">{t('health.spend.noClaimable')}</p>
              )
            ) : null}
          </section>
          <div className="grid items-start gap-5 lg:grid-cols-2 2xl:grid-cols-3">
            {!memberId ? (
              <Breakdown
                title={t('health.spend.byMember')}
                rows={q.data.byMember.map((m) => ({
                  key: m.memberId,
                  label: (
                    <span className="inline-flex items-center gap-2">
                      <MemberAvatar name={m.name} colorIndex={m.colorIndex} size={24} />
                      {m.name}
                    </span>
                  ),
                  total: m.total,
                }))}
              />
            ) : null}
            <Breakdown
              title={t('health.spend.byCategory')}
              rows={q.data.byCategory.map((c) => ({
                key: c.category,
                label: t(`records.billCategory.${c.category}`),
                total: c.total,
              }))}
            />
            <Breakdown
              title={t('health.spend.byEpisode')}
              rows={q.data.byEpisode.map((e) => ({ key: e.episodeId, label: e.title, total: e.total }))}
            />
          </div>
          {q.data.reimbursed > 0 ? (
            <p className="text-sm text-ink-2">
              {t('health.spend.reimbursed', { amount: formatTaka(q.data.reimbursed, locale) })}
            </p>
          ) : null}
        </>
      )}
    </div>
  )
}
