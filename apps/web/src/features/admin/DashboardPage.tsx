import { formatBytes, formatNumber } from '@jotno/shared/format'
import type { AdminDashboardDto } from '@jotno/shared/types/admin'
import { Link } from '@tanstack/react-router'
import { ErrorState } from '~/components/ui/ErrorState'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { AdminHeader } from './AdminShell'
import { DataTable } from './DataTable'
import { useAdmin } from './queries'

const usd = (v: number, digits = 2) => `$${v.toFixed(digits)}`

/** Admin dashboard (01 §14): totals, activity, AI cost this month, storage, queue health. */
export function DashboardPage() {
  const { t, locale } = useI18n()
  const q = useAdmin<AdminDashboardDto>('/dashboard')
  const n = (v: number) => formatNumber(v, locale)
  if (q.isPending) return <ListSkeleton rows={3} label={t('state.loading')} />
  if (q.isError) return <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
  const d = q.data
  const tiles: [string, string, string?][] = [
    [t('admin.dash.families'), n(d.families)],
    [t('admin.dash.users'), n(d.users)],
    [t('admin.dash.active7'), n(d.active7d)],
    [t('admin.dash.active30'), n(d.active30d)],
    [t('admin.dash.uploads'), n(d.uploadsThisMonth)],
    [t('admin.dash.questions'), n(d.questionsThisMonth)],
    [t('admin.dash.storage'), formatBytes(d.storageBytes, locale)],
    [t('admin.dash.pending'), n(d.pendingPayments), '/admin/payments'],
    [t('admin.dash.queued'), n(d.jobs.queued)],
    [t('admin.dash.failed'), n(d.jobs.failed), '/admin/jobs'],
  ]
  const total = d.aiCostThisMonth.reduce((a, c) => a + c.costUsd, 0)
  return (
    <>
      <AdminHeader title={t('admin.nav.dashboard')} />
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(([label, value, to]) => (
          <div key={label} className="relative rounded-card border border-line bg-surface p-3 hover:bg-sunken">
            <dt className="text-sm text-ink-2">
              {to ? (
                <Link to={to} className="after:absolute after:inset-0">
                  {label}
                </Link>
              ) : (
                label
              )}
            </dt>
            <dd className="font-heading text-xl font-semibold tabular">{value}</dd>
          </div>
        ))}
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
