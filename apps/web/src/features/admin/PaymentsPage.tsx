import { formatDate, formatTaka, formatTime } from '@jotno/shared/format'
import { formatBdPhone } from '@jotno/shared/phone'
import type { AdminPaymentRow } from '@jotno/shared/types/admin'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { Sheet } from '~/components/ui/Sheet'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { TextArea } from '~/components/ui/TextArea'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { AdminHeader } from './AdminShell'
import { DataTable } from './DataTable'
import { planLabel } from './plan-label'
import { useAdmin } from './queries'

const TONE: Record<AdminPaymentRow['status'], string> = {
  pending: 'bg-amber-bg text-amber',
  approved: 'bg-success-bg text-success-ink',
  rejected: 'bg-high-bg text-high',
}

/** Payment requests (01 §14): pending first; approve, or reject with a reason the family sees. */
export function PaymentsPage() {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const q = useAdmin<{ payments: AdminPaymentRow[] }>('/payments')
  const [reject, setReject] = useState<AdminPaymentRow | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  const act = async (id: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(id)
    try {
      await fn()
      await qc.invalidateQueries({ queryKey: ['admin'] })
      toast.success(done)
      return true
    } catch (e) {
      toast.error(errorMessage(e, t))
      return false
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <AdminHeader title={t('admin.nav.payments')} />
      {q.isPending ? (
        <ListSkeleton rows={4} label={t('state.loading')} />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
      ) : (
        <DataTable
          caption={t('admin.nav.payments')}
          rows={q.data.payments}
          rowKey={(r) => r.id}
          empty={t('admin.payments.empty')}
          columns={[
            {
              key: 'family',
              label: t('admin.col.family'),
              cell: (r) => (
                <Link
                  to="/admin/families/$familyId"
                  params={{ familyId: r.familyId }}
                  className="font-semibold text-primary"
                >
                  {r.familyName}
                </Link>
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
              cell: (r) => <span className="font-semibold whitespace-nowrap tabular">{r.trxId}</span>,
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
              cell: (r) => (
                <span
                  className={cn('rounded-full px-2 py-0.5 text-sm font-semibold whitespace-nowrap', TONE[r.status])}
                >
                  {t(`plan.status.${r.status}`)}
                </span>
              ),
            },
          ]}
          actions={(r) =>
            r.status === 'pending' ? (
              <>
                <Button
                  size="sm"
                  loading={busy === r.id}
                  onClick={() =>
                    void act(r.id, () => api.post(`/admin/payments/${r.id}/approve`), t('admin.payments.approved'))
                  }
                >
                  {t('admin.payments.approve')}
                </Button>
                <Button
                  size="sm"
                  variant="destructiveOutline"
                  onClick={() => {
                    setReason('')
                    setReject(r)
                  }}
                >
                  {t('admin.payments.reject')}
                </Button>
              </>
            ) : null
          }
        />
      )}
      <Sheet
        open={reject !== null}
        onOpenChange={(o) => !o && setReject(null)}
        title={t('admin.payments.rejectTitle', { trx: reject?.trxId ?? '' })}
        footer={
          <Button
            block
            variant="destructive"
            disabled={!reason.trim()}
            loading={busy === reject?.id}
            onClick={async () => {
              if (!reject) return
              const ok = await act(
                reject.id,
                () => api.post(`/admin/payments/${reject.id}/reject`, { reason: reason.trim() }),
                t('admin.payments.rejected'),
              )
              if (ok) setReject(null)
            }}
          >
            {t('admin.payments.reject')}
          </Button>
        }
      >
        <TextArea
          label={t('admin.payments.reason')}
          hint={t('admin.payments.reasonHint')}
          value={reason}
          maxLength={300}
          onChange={(e) => setReason(e.target.value)}
        />
      </Sheet>
    </>
  )
}
