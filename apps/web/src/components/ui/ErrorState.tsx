import { Bug, CircleAlert, RefreshCw } from 'lucide-react'
import { openBugReport, useBugReportAvailable } from '~/features/feedback/bug-report'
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
  const canReport = useBugReportAvailable()
  return (
    <div
      role="alert"
      className={cn('flex flex-col items-start gap-3 rounded-card border border-high/30 bg-high-bg p-4', className)}
    >
      <p className="flex items-start gap-2 text-high">
        <CircleAlert size={20} aria-hidden className="mt-0.5 shrink-0" />
        <span>{message ?? t('state.errorGeneric')}</span>
      </p>
      {onRetry || canReport ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {onRetry ? (
            <Button variant="secondary" size="sm" icon={<RefreshCw size={18} aria-hidden />} onClick={onRetry}>
              {t('action.retry')}
            </Button>
          ) : null}
          {canReport ? (
            <button
              type="button"
              onClick={() => openBugReport(message ?? t('state.errorGeneric'))}
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-2 underline underline-offset-4 hover:text-ink"
            >
              <Bug size={16} aria-hidden className="shrink-0" />
              {t('bug.fromError')}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
