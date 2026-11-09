import type { Condition } from '@jotno/shared/types/api'
import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '~/components/ui/Button'
import { ChoiceChip } from '~/components/ui/Chip'
import { TextField } from '~/components/ui/TextField'
import { useT } from '~/i18n/context'

const SUGGESTIONS = ['diabetes', 'hypertension', 'asthma', 'thyroid', 'kidney', 'heart'] as const

/** Chronic conditions with one-tap suggestions. */
export function ConditionEditor({ value, onChange }: { value: Condition[]; onChange: (v: Condition[]) => void }) {
  const t = useT()
  const [custom, setCustom] = useState('')
  const names = new Set(value.map((c) => c.name.toLowerCase()))
  const add = (name: string) => {
    const n = name.trim()
    if (!n || names.has(n.toLowerCase())) return
    onChange([...value, { name: n, sinceYear: null, note: null }])
  }
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-md font-semibold">{t('family.conditions')}</legend>
      {value.length ? (
        <ul className="flex flex-wrap gap-2">
          {value.map((c) => (
            <li key={c.name}>
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x.name !== c.name))}
                aria-label={t('family.removeCondition', { name: c.name })}
                className="press inline-flex min-h-12 items-center gap-1.5 rounded-input border border-tint-line bg-tint px-3.5 font-medium text-heading"
              >
                {c.name}
                <X size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => {
          const label = t(`family.condition.${s}`)
          return names.has(label.toLowerCase()) ? null : (
            <ChoiceChip key={s} selected={false} onClick={() => add(label)}>
              <Plus size={16} aria-hidden />
              {label}
            </ChoiceChip>
          )
        })}
      </div>
      <div className="flex items-end gap-2">
        <TextField
          className="flex-1"
          label={t('family.otherCondition')}
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
        />
        <Button
          variant="secondary"
          onClick={() => {
            add(custom)
            setCustom('')
          }}
        >
          {t('family.addConditionShort')}
        </Button>
      </div>
    </fieldset>
  )
}
