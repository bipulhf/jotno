import { CircleAlert, RefreshCw } from 'lucide-react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { Button } from './Button'

/** Inline, actionable error with a retry. */
export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message?: string
  onRetry?: () => void
  className?: string | undefined
}) {
  const t = useT()
  return (
    <div
      role="alert"
      className={cn('flex flex-col items-start gap-3 rounded-card border border-high/30 bg-high-bg p-4', className)}
    >
      <p className="flex items-start gap-2 text-high">
        <CircleAlert size={20} aria-hidden className="mt-0.5 shrink-0" />
        <span>{message ?? t('state.errorGeneric')}</span>
      </p>
      {onRetry ? (
        <Button variant="secondary" size="sm" icon={<RefreshCw size={18} aria-hidden />} onClick={onRetry}>
          {t('action.retry')}
        </Button>
      ) : null}
    </div>
  )
}
