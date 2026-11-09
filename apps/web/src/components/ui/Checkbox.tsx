import { Check } from 'lucide-react'
import { type InputHTMLAttributes, type ReactNode, type Ref, useId } from 'react'
import { cn } from '~/lib/cn'

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'id'> & {
  label: ReactNode
  error?: string | undefined
  ref?: Ref<HTMLInputElement>
}

/** Full-sentence label checkbox; the whole row (≥ 48 px) is the touch target. */
export function Checkbox({ label, error, className, ref, ...input }: CheckboxProps) {
  const id = useId()
  return (
    <div className={cn('space-y-1', className)}>
      <label htmlFor={id} className="flex min-h-12 cursor-pointer items-start gap-3 py-1">
        <span className="relative mt-0.5 inline-flex size-6 shrink-0">
          <input
            ref={ref}
            id={id}
            type="checkbox"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-err` : undefined}
            className={cn(
              'peer size-6 cursor-pointer appearance-none rounded-[6px] border-2 bg-surface checked:border-primary checked:bg-primary',
              error ? 'border-high' : 'border-line-strong',
            )}
            {...input}
          />
          <Check
            size={18}
            strokeWidth={3}
            aria-hidden
            className="pointer-events-none absolute top-[3px] left-[3px] hidden text-on-primary peer-checked:block"
          />
        </span>
        <span className="flex-1 text-ink">{label}</span>
      </label>
      {error ? (
        <p id={`${id}-err`} role="alert" className="pl-9 text-sm font-medium text-high">
          {error}
        </p>
      ) : null}
    </div>
  )
}
