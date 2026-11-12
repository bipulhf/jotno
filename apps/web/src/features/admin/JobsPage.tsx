import { formatDate, formatNumber, formatRelative, formatTime } from '@jotno/shared/format'
import type { AdminDashboardDto, AdminJob } from '@jotno/shared/types/admin'
import { useQueryClient } from '@tanstack/react-query'
import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { AdminTableSkeleton } from '~/components/skeletons/AdminSkeletons'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { AdminHeader } from './AdminShell'
import { DataTable } from './DataTable'
import { useAdmin } from './queries'

/** Failed jobs (01 §14): the queue at a glance, each failure's error, and retry one or all. */
export function JobsPage() {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const q = useAdmin<{ jobs: AdminJob[] }>('/jobs')
  const dash = useAdmin<AdminDashboardDto>('/dashboard')
  const [busy, setBusy] = useState<string | null>(null)
  const n = (v: number) => formatNumber(v, locale)
  const now = new Date()

  const retry = async (ids: string[], key: string) => {
    setBusy(key)
    try {
      for (const id of ids) await api.post(`/admin/jobs/${id}/retry`)
      await qc.invalidateQueries({ queryKey: ['admin'] })
      toast.success(ids.length > 1 ? t('admin.jobs.retriedAll', { count: ids.length }) : t('admin.jobs.retried'))
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(null)
    }
  }

  const jobs = q.data?.jobs ?? []
  return (
    <>
      <AdminHeader
        title={t('admin.jobs.title')}
        description={t('admin.desc.jobs')}
        action={
          jobs.length > 1 ? (
            <Button
              size="sm"
              icon={<RotateCcw size={16} aria-hidden />}
              loading={busy === 'all'}
              onClick={() =>
                void retry(
                  jobs.map((j) => j.id),
                  'all',
                )
              }
            >
              {t('admin.jobs.retryAll')}
            </Button>
          ) : null
        }
      />
      {dash.data ? (
        <dl className="flex flex-wrap gap-2">
          {(
            [
              [t('admin.jobs.waitingNow'), dash.data.jobs.queued, false],
              [t('admin.jobs.failedNow'), dash.data.jobs.failed, dash.data.jobs.failed > 0],
            ] as const
          ).map(([label, value, bad]) => (
            <div
              key={label}
              className={cn(
                'flex min-h-11 items-center gap-2 rounded-full border px-4',
                bad ? 'border-high/40 bg-high-bg' : 'border-line bg-surface',
              )}
            >
              <dt className="text-sm text-ink-2">{label}</dt>
              <dd className={cn('font-heading font-semibold tabular', bad && 'text-high')}>{n(value)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {q.isPending ? (
        <AdminTableSkeleton rows={4} />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
      ) : (
        <DataTable
          caption={t('admin.nav.jobs')}
          rows={jobs}
          rowKey={(r) => r.id}
          empty={t('admin.jobs.none')}
          columns={[
            {
              key: 'type',
              label: t('admin.jobs.type'),
              cell: (r) => <span className="font-mono text-sm">{r.type}</span>,
            },
            {
              key: 'error',
              label: t('admin.jobs.error'),
              cell: (r) =>
                r.lastError ? (
                  <code className="block max-w-xl rounded-input bg-high-bg px-2.5 py-1.5 font-mono text-sm break-all whitespace-pre-wrap text-high">
                    {r.lastError}
                  </code>
                ) : (
                  '-'
                ),
            },
            { key: 'tries', label: t('admin.jobs.tries'), align: 'end', cell: (r) => n(r.attempts) },
            {
              key: 'when',
              label: t('admin.col.created'),
              cell: (r) => (
                <span className="whitespace-nowrap">
                  {formatRelative(new Date(r.createdAt), now, locale)}
                  <span className="block text-xs text-ink-2">
                    {`${formatDate(r.createdAt, locale, 'dayMonth')}, ${formatTime(new Date(r.createdAt), locale)}`}
                  </span>
                </span>
              ),
            },
          ]}
          actions={(r) => (
            <Button size="sm" variant="secondary" loading={busy === r.id} onClick={() => void retry([r.id], r.id)}>
              {t('action.retry')}
            </Button>
          )}
        />
      )}
    </>
  )
}
