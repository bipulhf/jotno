import { formatDate, formatTime } from '@jotno/shared/format'
import type { AdminBugReportDto, BugStatus } from '@jotno/shared/types/feedback'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Check, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { AdminTableSkeleton } from '~/components/skeletons/AdminSkeletons'
import { Button } from '~/components/ui/Button'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { AdminHeader } from './AdminShell'
import { Pill } from './Pill'
import { useAdmin } from './queries'

type Filter = BugStatus | 'all'

/** Problems people reported from the app: what they wrote, where they were, on what device. */
export function BugReportsPage() {
  const { t } = useI18n()
  const [filter, setFilter] = useState<Filter>('open')
  const q = useAdmin<{ reports: AdminBugReportDto[] }>(`/bug-reports?status=${filter}`)
  return (
    <>
      <AdminHeader title={t('admin.bugs.title')} description={t('admin.desc.bugs')} />
      <SegmentedControl
        label={t('admin.bugs.filter')}
        value={filter}
        onChange={setFilter}
        className="max-w-sm"
        segments={[
          { value: 'open', label: t('admin.bugs.open') },
          { value: 'fixed', label: t('admin.bugs.fixed') },
          { value: 'all', label: t('admin.bugs.all') },
        ]}
      />
      {q.isPending ? (
        <AdminTableSkeleton rows={4} cols={2} />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
      ) : q.data.reports.length === 0 ? (
        <EmptyState title={t('admin.bugs.none')} />
      ) : (
        <ul className="space-y-3">
          {q.data.reports.map((r) => (
            <li key={r.id}>
              <BugCard report={r} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function BugCard({ report: r }: { report: AdminBugReportDto }) {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  const when = (iso: string) => `${formatDate(iso, locale, 'dayMonth')}, ${formatTime(new Date(iso), locale)}`
  const c = r.context
  const facts: [string, string][] = [
    [t('admin.bugs.screen'), c.path],
    [
      t('admin.bugs.device'),
      [
        c.viewport,
        c.locale,
        c.theme,
        c.online ? null : t('admin.bugs.offline'),
        c.standalone ? t('admin.bugs.installed') : null,
      ]
        .filter(Boolean)
        .join(' · '),
    ],
    ...(c.error ? [[t('admin.bugs.error'), c.error] as [string, string]] : []),
    [t('admin.bugs.browser'), c.userAgent],
  ]

  const setStatus = async (status: BugStatus) => {
    setBusy(true)
    try {
      await api.put(`/admin/bug-reports/${r.id}`, { status })
      await qc.invalidateQueries({ queryKey: ['admin'] })
      toast.success(t(status === 'fixed' ? 'admin.bugs.markedFixed' : 'admin.bugs.reopened'))
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="space-y-3 rounded-card border border-line bg-surface p-4 shadow-soft md:p-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-2">
          {r.user ? (
            <Link
              to="/admin/users/$userId"
              params={{ userId: r.user.id }}
              className="font-semibold text-ink underline-offset-4 hover:underline"
            >
              {r.user.name}
            </Link>
          ) : (
            <span className="font-semibold text-ink">{t('admin.bugs.deletedUser')}</span>
          )}
          {r.family ? ` · ${r.family.name}` : ''} · {when(r.createdAt)}
        </p>
        {r.status === 'fixed' ? (
          <Pill>
            <Check size={14} aria-hidden />
            {t('admin.bugs.fixed')}
          </Pill>
        ) : (
          <Pill tone="danger">{t('admin.bugs.open')}</Pill>
        )}
      </header>
      <p className="break-words whitespace-pre-wrap text-ink">{r.message}</p>
      <dl className="grid gap-x-4 gap-y-1.5 rounded-input bg-sunken p-3 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
        {facts.map(([k, val]) => (
          <div key={k} className="contents">
            <dt className="text-ink-2">{k}</dt>
            <dd className="mb-1.5 break-all text-ink sm:mb-0">{val}</dd>
          </div>
        ))}
      </dl>
      <div className="flex justify-end">
        {r.status === 'open' ? (
          <Button
            size="sm"
            loading={busy}
            icon={<Check size={18} aria-hidden />}
            onClick={() => void setStatus('fixed')}
          >
            {t('admin.bugs.markFixed')}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="secondary"
            loading={busy}
            icon={<RotateCcw size={18} aria-hidden />}
            onClick={() => void setStatus('open')}
          >
            {t('admin.bugs.reopen')}
          </Button>
        )}
      </div>
    </article>
  )
}
