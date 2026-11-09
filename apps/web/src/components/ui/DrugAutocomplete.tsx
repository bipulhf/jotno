import type { DrugDto } from '@jotno/shared/types/records'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useState } from 'react'
import { api } from '~/lib/api'
import { cn } from '~/lib/cn'
import { inputClass } from './Field'

/** Combobox: free text allowed; picking a suggestion links the drug database entry. */
export function DrugAutocomplete({
  label,
  value,
  onChange,
  onPick,
  error,
  autoFocus,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  onPick: (d: DrugDto) => void
  error?: string | undefined
  autoFocus?: boolean
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [q, setQ] = useState(value)
  useEffect(() => {
    const h = setTimeout(() => setQ(value), 200)
    return () => clearTimeout(h)
  }, [value])
  const res = useQuery({
    queryKey: ['drugs', q],
    enabled: q.trim().length >= 2,
    queryFn: () => api.get<{ drugs: DrugDto[] }>(`/drugs?q=${encodeURIComponent(q.trim())}`),
    staleTime: 300_000,
  })
  const items = res.data?.drugs ?? []
  const show = open && items.length > 0 && value.trim().length >= 2
  const pick = (d: DrugDto) => {
    onPick(d)
    setOpen(false)
  }
  return (
    <div className="relative space-y-1.5">
      <label htmlFor={id} className="block font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        role="combobox"
        aria-expanded={show}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={show && active >= 0 ? `${id}-o${active}` : undefined}
        aria-invalid={error ? true : undefined}
        autoComplete="off"
        autoCapitalize="words"
        autoFocus={autoFocus}
        value={value}
        className={inputClass(Boolean(error))}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!show) return
          if (e.key === 'ArrowDown') setActive((a) => Math.min(items.length - 1, a + 1))
          else if (e.key === 'ArrowUp') setActive((a) => Math.max(0, a - 1))
          else if (e.key === 'Enter' && active >= 0 && items[active]) {
            e.preventDefault()
            pick(items[active])
          } else return
          e.preventDefault()
        }}
      />
      {error ? (
        <p role="alert" className="text-sm font-medium text-high">
          {error}
        </p>
      ) : null}
      {show ? (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-card border border-line bg-surface shadow-float"
        >
          {items.map((d, i) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: keyboard handled on the input (combobox pattern)
            <li
              key={d.id}
              id={`${id}-o${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(d)}
              className={cn(
                'flex min-h-12 cursor-pointer flex-col justify-center px-3 py-1.5',
                i === active ? 'bg-tint' : 'hover:bg-sunken',
              )}
            >
              <span className="font-semibold">
                {d.brandName}
                {d.strength ? ` ${d.strength}` : ''}
              </span>
              <span className="text-sm text-ink-2">
                {d.genericName}
                {d.form ? ` · ${d.form}` : ''}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
