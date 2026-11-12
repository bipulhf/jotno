import { Search } from 'lucide-react'
import { type ChangeEvent, useId } from 'react'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { cn } from '~/lib/cn'

/** Stable colour for an account or family: the same id always gets the same member colour. */
const colorFor = (id: string) => {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h % 8
}

/** Initials avatar for a user or family in admin lists (decorative: the name sits beside it). */
export function EntityAvatar({ id, name, size = 32 }: { id: string; name: string; size?: 32 | 40 | 56 }) {
  return <MemberAvatar name={name} colorIndex={colorFor(id)} size={size} />
}

/** Compact search box for list toolbars: a visible label, a search icon, and the hint as placeholder. */
export function SearchField({
  label,
  hint,
  value,
  onChange,
  className,
}: {
  label: string
  hint?: string | undefined
  value: string
  onChange: (e: ChangeEvent<HTMLInputElement>) => void
  className?: string | undefined
}) {
  const id = useId()
  return (
    <div className={cn('min-w-0 space-y-1', className)}>
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <Search
          size={18}
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-2"
        />
        <input
          id={id}
          type="search"
          value={value}
          onChange={onChange}
          placeholder={hint}
          className="block min-h-11 w-full rounded-input border border-line-strong bg-surface pr-3.5 pl-10 text-base text-ink placeholder:text-ink-2 focus-visible:outline-3 focus-visible:outline-offset-0 focus-visible:outline-focus"
        />
      </div>
    </div>
  )
}

/** One-choice filter as a row of chips with counts (a radio group). Scrolls sideways on narrow phones. */
export function FilterChips<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; count?: string | undefined }[]
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o.value === value
        return (
          // biome-ignore lint/a11y/useSemanticElements: chip radio
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              'press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors',
              on ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface text-ink hover:bg-sunken',
            )}
          >
            {o.label}
            {o.count !== undefined ? (
              <span
                className={cn(
                  'rounded-full px-1.5 text-xs tabular',
                  on ? 'bg-on-primary/20 text-on-primary' : 'bg-sunken text-ink-2',
                )}
              >
                {o.count}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
