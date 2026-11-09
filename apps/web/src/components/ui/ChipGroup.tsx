import { useId } from 'react'
import { ChoiceChip } from './Chip'

export type ChipOption<T extends string> = { value: T; label: string }

/** Labelled single-select chip row (≤ 7 options). */
export function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  error,
  allowDeselect = true,
}: {
  label: string
  options: ChipOption<T>[]
  value: T | null | undefined
  onChange: (v: T | null) => void
  error?: string | undefined
  allowDeselect?: boolean
}) {
  const id = useId()
  return (
    <fieldset className="space-y-2" aria-describedby={error ? `${id}-err` : undefined}>
      <legend className="mb-2 font-medium text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <ChoiceChip
            key={o.value}
            selected={value === o.value}
            onClick={() => onChange(value === o.value && allowDeselect ? null : o.value)}
          >
            {o.label}
          </ChoiceChip>
        ))}
      </div>
      {error ? (
        <p id={`${id}-err`} role="alert" className="text-sm font-medium text-high">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}
