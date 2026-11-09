import { Check, Lock, TriangleAlert } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '~/lib/cn'

export type ChipVariant =
  | 'neutral'
  | 'allergy'
  | 'condition'
  | 'private'
  | 'needsCheck'
  | 'episode'
  | 'info'
  | 'overdue'
  | 'done'

const VARIANT: Record<ChipVariant, string> = {
  neutral: 'bg-sunken text-ink-2 border-line',
  allergy: 'bg-high-bg text-high border-high/30',
  condition: 'bg-tint text-heading border-tint-line',
  private: 'bg-sunken text-ink-2 border-line',
  needsCheck: 'bg-amber-bg text-amber border-amber/30',
  episode: 'bg-tint text-primary border-tint-line',
  info: 'bg-low-bg text-low border-low/30',
  overdue: 'bg-high-bg text-high border-high/30',
  done: 'bg-success-bg text-success-ink border-success-ink/20',
}

const ICON: Partial<Record<ChipVariant, ReactNode>> = {
  allergy: <TriangleAlert size={16} aria-hidden />,
  private: <Lock size={14} aria-hidden />,
  needsCheck: <TriangleAlert size={14} aria-hidden />,
  overdue: <TriangleAlert size={14} aria-hidden />,
  done: <Check size={14} aria-hidden strokeWidth={2.5} />,
}

/** Static label chip (allergy, condition, private, needs-check, episode). */
export function Chip({
  variant = 'neutral',
  children,
  className,
}: {
  variant?: ChipVariant
  children: ReactNode
  className?: string | undefined
}) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-input border px-2 py-0.5 text-sm font-medium',
        VARIANT[variant],
        className,
      )}
    >
      {ICON[variant]}
      <span className="min-w-0 break-words">{children}</span>
    </span>
  )
}

export function AllergyChip({ name, severity }: { name: string; severity?: string }) {
  return (
    <Chip variant="allergy">
      {name}
      {severity ? ` · ${severity}` : ''}
    </Chip>
  )
}

export function ConditionChip({ name }: { name: string }) {
  return <Chip variant="condition">{name}</Chip>
}

/** Selectable chip (filters, quick picks). 48 px tall for touch. */
export function ChoiceChip({
  selected,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'press inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-input border px-3.5 text-sm font-medium',
        selected ? 'border-primary bg-primary text-on-primary' : 'border-line-strong/60 bg-surface text-ink-2',
        className,
      )}
      {...rest}
    >
      {selected ? <Check size={16} aria-hidden strokeWidth={2.5} className="-ml-0.5 shrink-0" /> : null}
      {children}
    </button>
  )
}
