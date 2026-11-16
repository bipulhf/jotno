import { formatBytes, formatDate, formatNumber, formatRelative, formatTaka } from '@jotno/shared/format'
import type { AdminDashboardDto, AdminUserPage } from '@jotno/shared/types/admin'
import { Link } from '@tanstack/react-router'
import { BarChart3, ChevronRight, UserRound } from 'lucide-react'
import { Fragment, lazy, Suspense } from 'react'
import { AdminTilesSkeleton } from '~/components/skeletons/AdminSkeletons'
import { buttonClass } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { Skeleton } from '~/components/ui/Skeleton'
import { useDocumentTitle } from '~/hooks/use-document-title'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { EntityAvatar } from './AdminBits'
import { sum, usd } from './analytics-format'
import { DashboardInbox } from './DashboardInbox'
import { useAdmin } from './queries'
import { StatTile } from './StatTile'

const Sparkline = lazy(() => import('~/components/ui/Sparkline').then((m) => ({ default: m.Sparkline })))

/** Decorative trend line under a tile (the tile's number carries the value). */
const trend = (values: number[]) => (
  <Suspense fallback={<span className="block h-6" />}>
    <Sparkline values={values} variant="area" className="block" />
  </Suspense>
)

type Row = { key: string; label: string; value: string; hint?: string | undefined; to: string; warn?: boolean }

/** A titled card of label → number rows; every row opens the screen where that number lives. */
function StatPanel({ id, title, rows }: { id: string; title: string; rows: Row[] }) {
  return (
    <section
      aria-labelledby={id}
      className="min-w-0 overflow-hidden rounded-card border border-line bg-surface shadow-soft"
    >
      <h2 id={id} className="px-4 pt-3.5 pb-1 font-heading text-md font-semibold">
        {title}
      </h2>
      <dl className="divide-y divide-line pb-1">
        {rows.map((r) => (
          <div
            key={r.key}
            className="relative flex min-h-12 items-center gap-3 px-4 py-2 transition-colors hover:bg-sunken/60"
          >
            <dt className="min-w-0 flex-1 text-sm text-ink-2">
              <Link to={r.to} className="after:absolute after:inset-0">
                {r.label}
              </Link>
              {r.hint ? <span className="block text-xs text-ink-2">{r.hint}</span> : null}
            </dt>
            <dd
              className={cn(
                'font-heading text-lg font-semibold tabular',
                r.warn ? 'rounded-full bg-amber-bg px-2 text-amber' : 'text-ink',
              )}
            >
              {r.value}
            </dd>
            <ChevronRight size={16} aria-hidden className="shrink-0 text-ink-3" />
          </div>
        ))}
      </dl>
    </section>
  )
}

/** The five newest accounts (same query as the first Users page), each opening its detail. */
function NewestUsers() {
  const { t, locale } = useI18n()
  const q = useAdmin<AdminUserPage>('/users?q=&page=0')
  const now = new Date()
  return (
    <section
      aria-labelledby="newest-h"
      className="min-w-0 overflow-hidden rounded-card border border-line bg-surface shadow-soft"
    >
      <div className="flex items-center justify-between gap-2 px-4 pt-2.5 pb-1">
        <h2 id="newest-h" className="font-heading text-md font-semibold">
          {t('admin.dash.newest')}
        </h2>
        <Link
          to="/admin/users"
          className="inline-flex min-h-11 items-center rounded-full px-2.5 text-sm font-semibold text-primary underline-offset-2 hover:bg-sunken hover:underline"
        >
          {t('action.seeAll')}
        </Link>
      </div>
      {q.isPending ? (
        <div className="space-y-3 px-4 py-3">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      ) : !q.data?.users.length ? (
        <p className="px-4 py-3 text-sm text-ink-2">{t('admin.users.none')}</p>
      ) : (
        <ul className="divide-y divide-line pb-1">
          {q.data.users.slice(0, 5).map((u) => (
            <li key={u.id}>
              <Link
                to="/admin/users/$userId"
                params={{ userId: u.id }}
                className="flex min-h-12 items-center gap-3 px-4 py-2 hover:bg-sunken"
              >
                <EntityAvatar id={u.id} name={u.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink">{u.name}</span>
                  <span className="block truncate text-xs text-ink-2">{u.familyName ?? t('admin.users.noFamily')}</span>
                </span>
                <span className="shrink-0 text-xs text-ink-2">
                  {formatRelative(new Date(u.createdAt), now, locale)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Families · users · paying · AI questions this month, each number in bold. */
function KpiLine({ d }: { d: AdminDashboardDto }) {
  const { t, locale } = useI18n()
  const parts = (
    [
      ['families', 'admin.inbox.kpiFamilies', d.families],
      ['users', 'admin.inbox.kpiUsers', d.users],
      ['paying', 'admin.inbox.kpiPaying', d.trends.payingFamilies],
      ['questions', 'admin.inbox.kpiQuestions', d.questionsThisMonth],
    ] as const
  ).map(([key, msg, count]) => {
    const text = t(msg, { count })
    const num = formatNumber(count, locale)
    const at = text.indexOf(num)
    return {
      key,
      node:
        at < 0 ? (
          text
        ) : (
          <>
            {text.slice(0, at)}
            <strong className="font-semibold text-ink tabular">{num}</strong>
            {text.slice(at + num.length)}
          </>
        ),
    }
  })
  return (
    <p className="flex flex-wrap gap-x-2 text-ink-2">
      {parts.map((p, i) => (
        <Fragment key={p.key}>
          {i > 0 ? <span aria-hidden>·</span> : null}
          <span className="whitespace-nowrap">{p.node}</span>
        </Fragment>
      ))}
    </p>
  )
}

/**
 * Admin dashboard (01 §14) as an inbox: the title and one line of headline numbers, then what is waiting on
 * the admin, then the platform's trends and numbers by area.
 */
export function DashboardPage() {
  const { t, locale } = useI18n()
  useDocumentTitle(t('admin.inbox.title'))
  const q = useAdmin<AdminDashboardDto>('/dashboard')
  return (
    <>
      <header className="admin-page-header flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-64 space-y-1">
          <p className="text-sm text-ink-2">{formatDate(new Date(), locale, 'long')}</p>
          <h1 className="font-heading text-2xl leading-tight font-bold tracking-tight text-heading md:text-[2.5rem]">
            {t('admin.inbox.title')}
          </h1>
          {q.data ? <KpiLine d={q.data} /> : q.isPending ? <Skeleton className="h-5 w-72 max-w-full" /> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/users" className={buttonClass('secondary', 'sm')}>
            <UserRound size={16} aria-hidden />
            {t('admin.dash.seeUsers')}
          </Link>
          <Link to="/admin/analytics" className={buttonClass('secondary', 'sm')}>
            <BarChart3 size={16} aria-hidden />
            {t('admin.dash.seeAnalytics')}
          </Link>
        </div>
      </header>
      <DashboardInbox />
      {q.isPending ? (
        <AdminTilesSkeleton />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
      ) : (
        <DashboardNumbers d={q.data} />
      )}
    </>
  )
}

/** The platform's trends and numbers by area, below the inbox. */
function DashboardNumbers({ d }: { d: AdminDashboardDto }) {
  const { t, locale } = useI18n()
  const n = (v: number) => formatNumber(v, locale)
  const total = d.aiCostThisMonth.reduce((a, c) => a + c.costUsd, 0)
  const totalCalls = d.aiCostThisMonth.reduce((a, c) => a + c.calls, 0)
  return (
    <section aria-labelledby="dash-numbers-h" className="space-y-3">
      <h2 id="dash-numbers-h" className="font-heading text-md font-semibold">
        {t('admin.inbox.overview')}
      </h2>
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <StatTile
          accent="lilac"
          label={t('admin.dash.trendSignups')}
          value={n(sum(d.trends.signupsDaily))}
          hint={`${t('common.today')}: ${n(d.trends.signupsDaily.at(-1) ?? 0)}`}
          to="/admin/analytics"
          chart={trend(d.trends.signupsDaily)}
        />
        <StatTile
          accent="lime"
          label={t('admin.dash.trendQuestions')}
          value={n(sum(d.trends.questionsMonthly))}
          hint={`${t('health.spend.thisMonth')}: ${n(d.trends.questionsMonthly.at(-1) ?? 0)}`}
          to="/admin/ai-usage"
          chart={trend(d.trends.questionsMonthly)}
        />
        <StatTile
          accent="sun"
          label={t('admin.dash.trendRevenue')}
          value={formatTaka(sum(d.trends.revenueMonthly), locale)}
          hint={`${t('health.spend.thisMonth')}: ${formatTaka(d.trends.revenueMonthly.at(-1) ?? 0, locale)}`}
          to="/admin/payments"
          chart={trend(d.trends.revenueMonthly)}
        />
      </dl>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <StatPanel
          id="dash-accounts"
          title={t('admin.dash.groupAccounts')}
          rows={[
            { key: 'families', label: t('admin.dash.families'), value: n(d.families), to: '/admin/families' },
            { key: 'users', label: t('admin.dash.users'), value: n(d.users), to: '/admin/users' },
            {
              key: 'paying',
              label: t('admin.dash.paying'),
              value: n(d.trends.payingFamilies),
              to: '/admin/analytics',
            },
            { key: 'a7', label: t('admin.dash.active7'), value: n(d.active7d), to: '/admin/analytics' },
            { key: 'a30', label: t('admin.dash.active30'), value: n(d.active30d), to: '/admin/analytics' },
          ]}
        />
        <StatPanel
          id="dash-ai"
          title={t('admin.dash.groupAi')}
          rows={[
            { key: 'uploads', label: t('admin.dash.uploads'), value: n(d.uploadsThisMonth), to: '/admin/ai-usage' },
            {
              key: 'questions',
              label: t('admin.dash.questions'),
              value: n(d.questionsThisMonth),
              to: '/admin/ai-usage',
            },
            {
              key: 'cost',
              label: t('admin.col.cost'),
              hint: `${t('admin.col.calls')}: ${n(totalCalls)}`,
              value: usd(total),
              to: '/admin/ai-usage',
            },
            // the month's cost per model, most expensive first
            ...[...d.aiCostThisMonth]
              .sort((a, b) => b.costUsd - a.costUsd)
              .map((c) => ({
                key: `${c.provider}/${c.model}`,
                label: c.model,
                hint: `${c.provider} · ${t('admin.col.calls')}: ${n(c.calls)}`,
                value: usd(c.costUsd, 3),
                to: '/admin/ai-usage',
              })),
          ]}
        />
        <StatPanel
          id="dash-ops"
          title={t('admin.dash.groupOps')}
          rows={[
            {
              key: 'pending',
              label: t('admin.dash.pending'),
              value: n(d.pendingPayments),
              to: '/admin/payments',
              warn: d.pendingPayments > 0,
            },
            { key: 'queued', label: t('admin.dash.queued'), value: n(d.jobs.queued), to: '/admin/jobs' },
            {
              key: 'failed',
              label: t('admin.dash.failed'),
              value: n(d.jobs.failed),
              to: '/admin/jobs',
              warn: d.jobs.failed > 0,
            },
            {
              key: 'storage',
              label: t('admin.dash.storage'),
              value: formatBytes(d.storageBytes, locale),
              to: '/admin/analytics',
            },
          ]}
        />
        <NewestUsers />
      </div>
    </section>
  )
}
