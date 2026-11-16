import { formatDate, formatNumber, formatTaka, formatTime } from '@jotno/shared/format'
import { formatBdPhone } from '@jotno/shared/phone'
import type { AdminPaymentRow } from '@jotno/shared/types/admin'
import { Link } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { AdminTableSkeleton } from '~/components/skeletons/AdminSkeletons'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { EntityAvatar, FilterChips } from './AdminBits'
import { AdminHeader } from './AdminShell'
import { DataTable } from './DataTable'
import { PaymentStatusPill } from './PaymentStatusPill'
import { CopyTrxButton, usePaymentReview } from './payment-actions'
import { planLabel } from './plan-label'
import { useAdmin } from './queries'

type Filter = AdminPaymentRow['status'] | 'all'

/**
 * Payment requests (01 §14): opens on the ones waiting (or on all when none wait); approve, or reject with a
 * reason the family sees.
 */
export function PaymentsPage() {
  const { t, locale } = useI18n()
  const q = useAdmin<{ payments: AdminPaymentRow[] }>('/payments')
  const { busy, approve, startReject, rejectSheet } = usePaymentReview()
  const [picked, setPicked] = useState<Filter | null>(null)
  const all = q.data?.payments
  const waiting = useMemo(() => (all ?? []).filter((p) => p.status === 'pending'), [all])
  const filter: Filter = picked ?? (waiting.length ? 'pending' : 'all')
  const rows = filter === 'all' ? (all ?? []) : (all ?? []).filter((p) => p.status === filter)

  return (
    <>
      <AdminHeader title={t('admin.nav.payments')} description={t('admin.desc.payments')} />
      {all ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FilterChips
            label={t('admin.payments.filter')}
            value={filter}
            onChange={setPicked}
            options={(
              [
                ['pending', t('admin.payments.fPending')],
                ['approved', t('admin.payments.fApproved')],
                ['rejected', t('admin.payments.fRejected')],
                ['all', t('admin.payments.fAll')],
              ] as const
            ).map(([value, label]) => ({
              value,
              label,
              count: formatNumber(value === 'all' ? all.length : all.filter((p) => p.status === value).length, locale),
            }))}
          />
          {waiting.length ? (
            <p className="text-sm font-medium text-ink-2" aria-live="polite">
              {t('admin.payments.waitingSum', {
                count: waiting.length,
                amount: formatTaka(
                  waiting.reduce((a, p) => a + p.amountBdt, 0),
                  locale,
                ),
              })}
            </p>
          ) : null}
        </div>
      ) : null}
      {q.isPending ? (
        <AdminTableSkeleton rows={4} />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
      ) : (
        <DataTable
          caption={t('admin.nav.payments')}
          rows={rows}
          rowKey={(r) => r.id}
          empty={t('admin.payments.empty')}
          columns={[
            {
              key: 'family',
              label: t('admin.col.family'),
              cell: (r) => (
                <span className="flex min-w-0 items-center gap-3">
                  <EntityAvatar id={r.familyId} name={r.familyName} />
                  <Link
                    to="/admin/families/$familyId"
                    params={{ familyId: r.familyId }}
                    className="inline-flex min-h-11 min-w-11 items-center font-semibold text-primary underline-offset-2 hover:underline lg:-my-2"
                  >
                    {r.familyName}
                  </Link>
                </span>
              ),
            },
            {
              key: 'amount',
              label: t('admin.col.amount'),
              cell: (r) =>
                `${formatTaka(r.amountBdt, locale)} · ${planLabel(r.planCode, t)} · ${t(`plan.period.${r.period}`)}`,
            },
            {
              key: 'trx',
              label: 'TrxID',
              cell: (r) => (
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span className="font-mono font-semibold tracking-wide">{r.trxId}</span>
                  <CopyTrxButton trx={r.trxId} className="lg:-my-2" />
                </span>
              ),
            },
            {
              key: 'sender',
              label: t('admin.col.sender'),
              cell: (r) => <span className="whitespace-nowrap">{formatBdPhone(r.senderPhone, locale)}</span>,
            },
            {
              key: 'when',
              label: t('admin.col.submitted'),
              cell: (r) =>
                `${formatDate(r.createdAt, locale, 'dayMonth')}, ${formatTime(new Date(r.createdAt), locale)}`,
            },
            {
              key: 'status',
              label: t('admin.col.status'),
              cell: (r) => <PaymentStatusPill status={r.status} />,
            },
          ]}
          actions={(r) =>
            r.status === 'pending' ? (
              <>
                <Button size="sm" loading={busy === r.id} onClick={() => void approve(r)}>
                  {t('admin.payments.approve')}
                </Button>
                <Button size="sm" variant="destructiveOutline" onClick={() => startReject(r)}>
                  {t('admin.payments.reject')}
                </Button>
              </>
            ) : null
          }
        />
      )}
      {rejectSheet}
    </>
  )
}
