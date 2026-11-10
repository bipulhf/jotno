import type { ChatStepDto } from '@jotno/shared/types/chat'
import { Check, ChevronDown, Loader2, Sparkles, X } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'

const KNOWN = new Set([
  'list_family_members',
  'get_member_profile',
  'search_records',
  'get_record',
  'list_medications',
  'get_lab_series',
  'list_lab_tests',
  'get_spending',
  'list_doctors_and_facilities',
  'list_episodes',
  'drug_lookup',
  'show_lab_chart',
  'propose_reminder',
  'propose_share_link',
  'propose_emergency_update',
  'propose_pharmacy_entry',
])

function StepRow({ step, i }: { step: ChatStepDto; i: number }) {
  const t = useT()
  const label = t(`ask.step.${KNOWN.has(step.tool) ? step.tool : 'other'}`)
  return (
    <li className="animate-slide-down flex items-start gap-2.5 text-sm" style={{ '--i': i } as CSSProperties}>
      <span
        className={cn(
          'mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full',
          step.status === 'running' && 'bg-violet-soft text-violet',
          step.status === 'done' && 'bg-success-bg text-success-ink',
          step.status === 'error' && 'bg-high-bg text-high',
        )}
      >
        {step.status === 'running' ? (
          <Loader2 size={12} aria-hidden className="animate-spin" />
        ) : step.status === 'done' ? (
          <Check size={12} aria-hidden />
        ) : (
          <X size={12} aria-hidden />
        )}
      </span>
      <span className="min-w-0 text-ink-2">
        <span className={cn(step.status === 'running' && 'text-ink')}>{label}</span>
        {step.detail ? <span className="text-ink-3"> · {step.detail}</span> : null}
        <span className="sr-only"> — {t(`ask.stepStatus.${step.status}`)}</span>
      </span>
    </li>
  )
}

/**
 * What the assistant did while answering. Live while it works; afterwards folded into one line
 * ("Looked at 3 things") that opens the list.
 */
export function ChatSteps({ steps, working }: { steps: ChatStepDto[]; working: boolean }) {
  const t = useT()
  if (!steps.length && !working) return null
  if (working)
    return (
      <div className="rounded-card border border-line bg-surface/70 p-3" aria-live="polite">
        <ol className="space-y-2">
          {steps.map((s, i) => (
            <StepRow key={s.id} step={s} i={i} />
          ))}
          {!steps.some((s) => s.status === 'running') ? (
            <li className="flex items-center gap-2.5 text-sm text-ink">
              <span className="inline-flex size-5 items-center justify-center rounded-full bg-violet-soft text-violet">
                <Sparkles size={12} aria-hidden className="animate-pulse" />
              </span>
              {steps.length ? t('ask.stepWriting') : t('ask.stepThinking')}
            </li>
          ) : null}
        </ol>
      </div>
    )
  return (
    <details className="group rounded-card border border-line bg-surface/70">
      <summary className="flex min-h-11 list-none items-center gap-2 px-3 text-sm text-ink-2 hover:text-ink [&::-webkit-details-marker]:hidden">
        <Check size={16} aria-hidden className="text-success-ink" />
        <span className="flex-1">{t('ask.stepsDone', { count: steps.length })}</span>
        <ChevronDown size={16} aria-hidden className="transition-transform group-open:rotate-180" />
      </summary>
      <ol className="space-y-2 px-3 pb-3">
        {steps.map((s, i) => (
          <StepRow key={s.id} step={s} i={i} />
        ))}
      </ol>
    </details>
  )
}
