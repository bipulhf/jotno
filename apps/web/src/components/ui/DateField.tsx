import { toLocalDate } from '@jotno/shared/dates'
import { formatDate } from '@jotno/shared/format'
import type { Ref } from 'react'
import { useI18n } from '~/i18n/context'
import { ChoiceChip } from './Chip'
import { Field, inputClass } from './Field'

/** Native date input (great on phones) + localised display + optional Today/Yesterday chips. */
export function DateField({
  label,
  value,
  onChange,
  error,
  hint,
  optionalLabel,
  quickChips = false,
  max,
  min,
  ref,
  name,
}: {
  label: string
  value: string | null | undefined
  onChange: (v: string | null) => void
  error?: string | undefined
  hint?: string | undefined
  optionalLabel?: string | undefined
  quickChips?: boolean
  max?: string
  min?: string
  ref?: Ref<HTMLInputElement>
  name?: string
}) {
  const { t, locale } = useI18n()
  const today = toLocalDate(new Date())
  const yesterday = toLocalDate(new Date(Date.now() - 86_400_000))
  return (
    <Field label={label} hint={hint} error={error} optionalLabel={optionalLabel}>
      {({ id, describedBy, invalid }) => (
        <div className="space-y-2">
          <input
            ref={ref}
            id={id}
            name={name}
            type="date"
            value={value ?? ''}
            max={max}
            min={min}
            onChange={(e) => onChange(e.target.value || null)}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            className={inputClass(invalid)}
          />
          {value ? <p className="text-sm text-ink-2">{formatDate(value, locale)}</p> : null}
          {quickChips ? (
            <div className="flex gap-2">
              <ChoiceChip selected={value === today} onClick={() => onChange(today)}>
                {t('common.today')}
              </ChoiceChip>
              <ChoiceChip selected={value === yesterday} onClick={() => onChange(yesterday)}>
                {t('common.yesterday')}
              </ChoiceChip>
            </div>
          ) : null}
        </div>
      )}
    </Field>
  )
}
