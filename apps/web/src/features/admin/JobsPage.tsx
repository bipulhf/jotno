import { formatDate, formatNumber, formatTime } from '@jotno/shared/format'
import type { AdminJob } from '@jotno/shared/types/admin'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { AdminHeader } from './AdminShell'
import { DataTable } from './DataTable'
import { useAdmin } from './queries'

/** Failed jobs (01 §14) with their error and a retry button. */
export function JobsPage() {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const q = useAdmin<{ jobs: AdminJob[] }>('/jobs')
  return (
    <>
      <AdminHeader title={t('admin.jobs.title')} />
      {q.isPending ? (
        <ListSkeleton rows={4} label={t('state.loading')} />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
      ) : (
        <DataTable
          caption={t('admin.nav.jobs')}
          rows={q.data.jobs}
          rowKey={(r) => r.id}
          empty={t('admin.jobs.none')}
          columns={[
            { key: 'type', label: t('admin.jobs.type'), cell: (r) => r.type },
            {
              key: 'error',
              label: t('admin.jobs.error'),
              cell: (r) => <span className="break-all">{r.lastError ?? '—'}</span>,
            },
            { key: 'tries', label: t('admin.jobs.tries'), cell: (r) => formatNumber(r.attempts, locale) },
            {
              key: 'when',
              label: t('admin.col.created'),
              cell: (r) =>
                `${formatDate(r.createdAt, locale, 'dayMonth')}, ${formatTime(new Date(r.createdAt), locale)}`,
            },
          ]}
          actions={(r) => (
            <Button
              size="sm"
              onClick={async () => {
                try {
                  await api.post(`/admin/jobs/${r.id}/retry`)
                  await qc.invalidateQueries({ queryKey: ['admin'] })
                  toast.success(t('admin.jobs.retried'))
                } catch (e) {
                  toast.error(errorMessage(e, t))
                }
              }}
            >
              {t('action.retry')}
            </Button>
          )}
        />
      )}
    </>
  )
}
