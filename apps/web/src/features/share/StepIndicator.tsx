import { Check } from 'lucide-react'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'

/** "1 Records · 2 Summary · 3 Link" (02 §6.13). */
export function StepIndicator({ step, labels }: { step: number; labels: string[] }) {
  const { t } = useI18n()
  return (
    <ol aria-label={t('share.steps')} className="flex items-center gap-2">
      {labels.map((label, i) => {
        const n = i + 1
        const done = n < step
        const current = n === step
        return (
          <li
            key={label}
            aria-current={current ? 'step' : undefined}
            className="flex min-w-0 flex-1 items-center gap-2"
          >
            <span
              className={cn(
                'inline-flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular',
                done || current ? 'bg-primary text-on-primary' : 'border border-line-strong text-ink-2',
              )}
            >
              {done ? <Check size={16} strokeWidth={3} aria-hidden /> : t('share.stepNo', { n })}
            </span>
            <span
              className={cn('truncate text-sm', current ? 'font-semibold text-ink' : 'text-ink-2 max-[399px]:sr-only')}
            >
              {label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
