import { cn } from '~/lib/cn'

export type Segment<T extends string> = { value: T; label: string; lang?: string }

/** Segmented toggle (radio group). Use for ≤ 4 options. */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  label,
  size = 'md',
  className,
}: {
  segments: Segment<T>[]
  value: T
  onChange: (v: T) => void
  label: string
  size?: 'md' | 'sm'
  className?: string | undefined
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('inline-flex w-full rounded-input bg-sunken p-1', className)}
    >
      {segments.map((s) => {
        const selected = s.value === value
        return (
          // biome-ignore lint/a11y/useSemanticElements: segmented radio
          <button
            key={s.value}
            type="button"
            role="radio"
            aria-checked={selected}
            lang={s.lang}
            onClick={() => onChange(s.value)}
            className={cn(
              'press flex-1 rounded-[8px] px-3 font-semibold',
              size === 'md' ? 'min-h-11 text-base' : 'min-h-11 text-sm',
              selected ? 'bg-surface text-primary shadow-sm ring-2 ring-primary' : 'text-ink-2',
            )}
          >
            {s.label}
          </button>
        )
      })}
    </div>
  )
}
