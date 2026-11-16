import { formatDate, formatNumber, formatTaka, formatTime } from '@jotno/shared/format'
import { formatBdPhone } from '@jotno/shared/phone'
import type { AdminPaymentRow } from '@jotno/shared/types/admin'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Copy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AdminTableSkeleton } from '~/components/skeletons/AdminSkeletons'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { Sheet } from '~/components/ui/Sheet'
import { TextArea } from '~/components/ui/TextArea'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { EntityAvatar, FilterChips } from './AdminBits'
import { AdminHeader } from './AdminShell'
import { DataTable } from './DataTable'
import { PaymentStatusPill } from './PaymentStatusPill'
import { planLabel } from './plan-label'
import { useAdmin } from './queries'

type Filter = AdminPaymentRow['status'] | 'all'

/**
 * Payment requests (01 §14): opens on the ones waiting (or on all when none wait); approve, or reject with a
 * reason the family sees.
 */
export function PaymentsPage() {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const q = useAdmin<{ payments: AdminPaymentRow[] }>('/payments')
  const [reject, setReject] = useState<AdminPaymentRow | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [picked, setPicked] = useState<Filter | null>(null)
  const all = q.data?.payments
  const waiting = useMemo(() => (all ?? []).filter((p) => p.status === 'pending'), [all])
  const filter: Filter = picked ?? (waiting.length ? 'pending' : 'all')
  const rows = filter === 'all' ? (all ?? []) : (all ?? []).filter((p) => p.status === filter)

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
                  <button
                    type="button"
                    aria-label={t('admin.payments.copy', { trx: r.trxId })}
                    className="press inline-flex size-11 items-center justify-center rounded-full text-ink-2 hover:bg-sunken hover:text-ink lg:-my-2"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(r.trxId)
                        toast.success(t('admin.payments.copied'))
                      } catch (e) {
                        toast.error(errorMessage(e, t))
                      }
                    }}
                  >
                    <Copy size={16} aria-hidden />
                  </button>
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
