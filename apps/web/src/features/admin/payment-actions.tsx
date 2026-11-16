import type { AdminPaymentRow } from '@jotno/shared/types/admin'
import { useQueryClient } from '@tanstack/react-query'
import { Copy } from 'lucide-react'
import { type ReactElement, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { Sheet } from '~/components/ui/Sheet'
import { TextArea } from '~/components/ui/TextArea'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'

export type PaymentReview = ReturnType<typeof usePaymentReview>

/**
 * Approve a payment request, or reject it with a reason the family sees (the reason sheet comes with it).
 * Shared by the Payments screen and the dashboard inbox; `onDone` runs once the request is handled.
 */
export function usePaymentReview(): {
  busy: string | null
  approve: (row: AdminPaymentRow, onDone?: () => void) => Promise<void>
  startReject: (row: AdminPaymentRow, onDone?: () => void) => void
  rejectSheet: ReactElement
} {
  const { t } = useI18n()
  const qc = useQueryClient()
  const [reject, setReject] = useState<AdminPaymentRow | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const afterReject = useRef<(() => void) | undefined>(undefined)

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

  const approve = async (row: AdminPaymentRow, onDone?: () => void) => {
    const ok = await act(row.id, () => api.post(`/admin/payments/${row.id}/approve`), t('admin.payments.approved'))
    if (ok) onDone?.()
  }

  const startReject = (row: AdminPaymentRow, onDone?: () => void) => {
    afterReject.current = onDone
    setReason('')
    setReject(row)
  }

  const rejectSheet = (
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
            if (ok) {
              setReject(null)
              afterReject.current?.()
            }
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
  )

  return { busy, approve, startReject, rejectSheet }
}

/** Icon button that copies a bKash TrxID (payments list, inbox detail). */
export function CopyTrxButton({ trx, className }: { trx: string; className?: string | undefined }) {
  const { t } = useI18n()
  return (
    <button
      type="button"
      aria-label={t('admin.payments.copy', { trx })}
      className={cn(
        'press inline-flex size-11 items-center justify-center rounded-full text-ink-2 hover:bg-sunken hover:text-ink',
        className,
      )}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(trx)
          toast.success(t('admin.payments.copied'))
        } catch (e) {
          toast.error(errorMessage(e, t))
        }
      }}
    >
      <Copy size={16} aria-hidden />
    </button>
  )
}
