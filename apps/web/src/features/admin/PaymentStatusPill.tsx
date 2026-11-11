import type { PaymentDto } from '@jotno/shared/types/billing'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'

const TONE: Record<PaymentDto['status'], string> = {
  pending: 'bg-amber-bg text-amber',
  approved: 'bg-success-bg text-success-ink',
  rejected: 'bg-high-bg text-high',
}

/** A payment request's status as a coloured pill (payments queue, family payment history). */
export function PaymentStatusPill({ status }: { status: PaymentDto['status'] }) {
  const t = useT()
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-sm font-semibold whitespace-nowrap', TONE[status])}>
      {t(`plan.status.${status}`)}
    </span>
  )
}
