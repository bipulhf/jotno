import { formatBytes, formatNumber, formatTaka } from '@jotno/shared/format'
import type { AdminDashboardDto } from '@jotno/shared/types/admin'
import { Link } from '@tanstack/react-router'
import { BarChart3, UserRound } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { AdminTilesSkeleton } from '~/components/skeletons/AdminSkeletons'
import { buttonClass } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { AdminHeader } from './AdminShell'
import { sum, usd } from './analytics-format'
import { DataTable } from './DataTable'
import { useAdmin } from './queries'
import { StatTile } from './StatTile'

const Sparkline = lazy(() => import('~/components/ui/Sparkline').then((m) => ({ default: m.Sparkline })))

/** Decorative trend line under a tile (the tile's number carries the value). */
const trend = (values: number[]) => (
  <Suspense fallback={<span className="block h-6" />}>
    <Sparkline values={values} className="block" />
  </Suspense>
)

/** Admin dashboard (01 §14): totals, activity, trends, AI cost this month, storage, queue health. */
export function DashboardPage() {
  const { t, locale } = useI18n()
  const q = useAdmin<AdminDashboardDto>('/dashboard')
  if (q.isPending) return <AdminTilesSkeleton />
  if (q.isError) return <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
  const d = q.data
  const n = (v: number) => formatNumber(v, locale)
  const total = d.aiCostThisMonth.reduce((a, c) => a + c.costUsd, 0)
  const totalCalls = d.aiCostThisMonth.reduce((a, c) => a + c.calls, 0)
  return (
    <>
      <AdminHeader
        title={t('admin.nav.dashboard')}
        action={
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/users" className={buttonClass('secondary', 'sm')}>
              <UserRound size={16} aria-hidden />
              {t('admin.dash.seeUsers')}
            </Link>
            <Link to="/admin/analytics" className={buttonClass('primary', 'sm')}>
              <BarChart3 size={16} aria-hidden />
              {t('admin.dash.seeAnalytics')}
            </Link>
          </div>
        }
      />
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <StatTile
          label={t('admin.dash.trendSignups')}
          value={n(sum(d.trends.signupsDaily))}
          hint={`${t('common.today')}: ${n(d.trends.signupsDaily.at(-1) ?? 0)}`}
          to="/admin/analytics"
          chart={trend(d.trends.signupsDaily)}
        />
        <StatTile
          label={t('admin.dash.trendQuestions')}
          value={n(sum(d.trends.questionsMonthly))}
          hint={`${t('health.spend.thisMonth')}: ${n(d.trends.questionsMonthly.at(-1) ?? 0)}`}
          to="/admin/ai-usage"
          chart={trend(d.trends.questionsMonthly)}
        />
        <StatTile
          label={t('admin.dash.trendRevenue')}
          value={formatTaka(sum(d.trends.revenueMonthly), locale)}
          hint={`${t('health.spend.thisMonth')}: ${formatTaka(d.trends.revenueMonthly.at(-1) ?? 0, locale)}`}
          to="/admin/payments"
          chart={trend(d.trends.revenueMonthly)}
        />
      </dl>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        <StatTile label={t('admin.dash.families')} value={n(d.families)} to="/admin/families" />
        <StatTile label={t('admin.dash.users')} value={n(d.users)} to="/admin/users" />
        <StatTile label={t('admin.dash.paying')} value={n(d.trends.payingFamilies)} to="/admin/analytics" />
        <StatTile label={t('admin.dash.active7')} value={n(d.active7d)} to="/admin/analytics" />
        <StatTile label={t('admin.dash.active30')} value={n(d.active30d)} to="/admin/analytics" />
        <StatTile label={t('admin.dash.uploads')} value={n(d.uploadsThisMonth)} to="/admin/ai-usage" />
        <StatTile label={t('admin.dash.questions')} value={n(d.questionsThisMonth)} to="/admin/ai-usage" />
        <StatTile
          label={t('admin.col.cost')}
          value={usd(total)}
          hint={`${t('admin.col.calls')}: ${n(totalCalls)}`}
          to="/admin/ai-usage"
        />
        <StatTile label={t('admin.dash.storage')} value={formatBytes(d.storageBytes, locale)} to="/admin/analytics" />
        <StatTile
          label={t('admin.dash.pending')}
          value={n(d.pendingPayments)}
          to="/admin/payments"
          tone={d.pendingPayments ? 'warning' : 'plain'}
        />
        <StatTile label={t('admin.dash.queued')} value={n(d.jobs.queued)} to="/admin/jobs" />
        <StatTile
          label={t('admin.dash.failed')}
          value={n(d.jobs.failed)}
          to="/admin/jobs"
          tone={d.jobs.failed ? 'warning' : 'plain'}
        />
      </dl>
      <section className="space-y-2" aria-labelledby="cost-h">
        <h2 id="cost-h" className="font-heading text-md font-semibold">
          {t('admin.dash.cost', { total: usd(total) })}
        </h2>
        <DataTable
          caption={t('admin.dash.costCaption')}
          rows={d.aiCostThisMonth}
          rowKey={(r) => `${r.provider}/${r.model}`}
          empty={t('admin.ai.noneYet')}
          columns={[
            { key: 'model', label: t('admin.col.model'), cell: (r) => r.model },
            { key: 'provider', label: t('admin.col.provider'), cell: (r) => r.provider },
            { key: 'calls', label: t('admin.col.calls'), cell: (r) => n(r.calls) },
            { key: 'cost', label: t('admin.col.cost'), cell: (r) => usd(r.costUsd, 3) },
          ]}
        />
      </section>
    </>
  )
}
