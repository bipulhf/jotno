import { CircleAlert } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import { cn } from '~/lib/cn'

export type FieldChrome = {
  label: string
  hint?: string | undefined
  error?: string | undefined
  optionalLabel?: string | undefined
}

/** Label above, hint, and error below (with icon) — shared by every form control. */
export function Field({
  label,
  hint,
  error,
  optionalLabel,
  children,
  className,
}: FieldChrome & {
  children: (ids: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode
  className?: string | undefined
}) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errId = error ? `${id}-err` : undefined
  const describedBy = [hintId, errId].filter(Boolean).join(' ') || undefined
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className="block font-medium text-ink">
        {label}
        {optionalLabel ? <span className="font-normal text-ink-2"> ({optionalLabel})</span> : null}
      </label>
      {hint ? (
        <p id={hintId} className="text-sm text-ink-2">
          {hint}
        </p>
      ) : null}
      {children({ id, describedBy, invalid: Boolean(error) })}
      {error ? (
        <p id={errId} role="alert" className="flex items-start gap-1.5 text-sm font-medium text-high">
          <CircleAlert size={16} aria-hidden className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  )
}

export const inputClass = (invalid: boolean) =>
  cn(
    'block w-full min-h-12 rounded-input border bg-surface px-3.5 text-base text-ink placeholder:text-ink-3',
    'focus-visible:outline-3 focus-visible:outline-focus focus-visible:outline-offset-0',
    invalid ? 'border-high border-2' : 'border-line-strong',
  )
