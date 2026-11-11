import { toBanglaDigits, toLatinDigits } from '@jotno/shared/digits'
import { parseDosePattern } from '@jotno/shared/rx/dose'
import type { MedicineInput } from '@jotno/shared/schemas/records'
import type { DrugSuggestion } from '@jotno/shared/types/review'
import { Check, Trash2, TriangleAlert } from 'lucide-react'
import { Card } from '~/components/ui/Card'
import { Checkbox } from '~/components/ui/Checkbox'
import { ChoiceChip } from '~/components/ui/Chip'
import { DrugAutocomplete } from '~/components/ui/DrugAutocomplete'
import { IconButton } from '~/components/ui/IconButton'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'

export type MedicineDraft = MedicineInput & {
  confidence?: number | undefined
  matched?: boolean | undefined
  closeMatch?: boolean | undefined
  addedOnline?: boolean | undefined
  secondLook?: boolean | undefined
  suggestions?: DrugSuggestion[] | undefined
}

const SLOTS = ['morning', 'noon', 'night'] as const
const TIMINGS = ['before_meal', 'after_meal', 'empty_stomach', 'bedtime', 'none'] as const

/** One medicine: name (drug DB), strength, dose pattern with morning/noon/night toggles, timing, duration, "continue". */
export function MedicineEditor({
  value,
  onChange,
  onRemove,
  index,
  needsCheck,
}: {
  value: MedicineDraft
  onChange: (m: MedicineDraft) => void
  onRemove: () => void
  index: number
  needsCheck?: boolean | undefined
}) {
  const { t, locale } = useI18n()
  const localDigits = (v: string) => (locale === 'bn' ? toBanglaDigits(v) : toLatinDigits(v))
  const parsed = parseDosePattern(value.dosePattern ?? '')
  const parts = parsed?.parts.length === 3 ? parsed.parts : [0, 0, 0]
  // matched drug: show the clean name; the line as written on the paper stays as a hint
  // unmatched lines read by AI still show the parsed name, not the whole line with dose and duration
  const matchedName = value.brand ? `${value.brand}${value.strength ? ` ${value.strength}` : ''}` : null
  // a close match shows the other near names too, so a wrong pick is one tap to fix
  const alternatives = (value.suggestions ?? []).filter((d) => d.id !== value.drugId)
  const toggle = (i: number) => {
    const next = [...parts]
    next[i] = (next[i] ?? 0) > 0 ? 0 : 1
    onChange({ ...value, dosePattern: next.join('+') })
  }
  return (
    <Card tone={needsCheck ? 'warning' : 'plain'} className="space-y-4 p-4" data-testid={`medicine-${index}`}>
      {needsCheck ? (
        <p className="flex items-center gap-1.5 text-sm font-semibold text-amber">
          <TriangleAlert size={16} aria-hidden />
          {value.matched === false
            ? t('review.reason.unmatched')
            : value.addedOnline
              ? t('review.reason.addedOnline')
              : value.secondLook
                ? t('review.reason.secondLook')
                : value.closeMatch
                  ? t('review.reason.close')
                  : t('review.reason.medicine')}
        </p>
      ) : null}
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <DrugAutocomplete
            label={t('records.med.name')}
            value={matchedName ?? value.rawText}
            onChange={(v) =>
              onChange({
                ...value,
                rawText: v,
                drugId: null,
                brand: null,
                generic: null,
                closeMatch: false,
                addedOnline: false,
                secondLook: false,
              })
            }
            onPick={(d) =>
              onChange({
                ...value,
                rawText: `${d.brandName}${d.strength ? ` ${d.strength}` : ''}`,
                drugId: d.id,
                brand: d.brandName,
                generic: d.genericName,
                strength: d.strength,
                form: d.form,
                closeMatch: false,
                addedOnline: false,
                secondLook: false,
              })
            }
          />
        </div>
        <IconButton
          label={t('records.med.remove', { n: index + 1 })}
          icon={<Trash2 size={20} aria-hidden />}
          onClick={onRemove}
        />
      </div>
      {value.generic ? (
        <p className="-mt-2 text-sm text-ink-2">{t('records.med.generic', { generic: value.generic })}</p>
      ) : null}
      {matchedName && value.rawText && value.rawText !== matchedName ? (
        <p className="-mt-2 text-sm break-words text-ink-2">{t('review.asWritten', { raw: value.rawText })}</p>
      ) : null}
      {!value.drugId && value.matched === false && !value.suggestions?.length ? (
        <p className="-mt-2 text-sm text-ink-2">{t('review.notInList')}</p>
      ) : null}
      {(!value.drugId || value.closeMatch) && alternatives.length ? (
        <div className="-mt-1 space-y-2">
          <p className="text-sm font-medium text-ink-2">
            {value.drugId ? t('records.med.orOneOf') : t('records.med.didYouMean')}
          </p>
          <div className="flex flex-wrap gap-2">
            {alternatives.map((d) => (
              <ChoiceChip
                key={d.id}
                selected={false}
                onClick={() =>
                  onChange({
                    ...value,
                    drugId: d.id,
                    brand: d.brandName,
                    generic: d.genericName,
                    strength: d.strength ?? value.strength ?? null,
                    form: d.form,
                    matched: true,
                    closeMatch: false,
                    addedOnline: false,
                  })
                }
              >
                {d.brandName}
                {d.strength ? ` ${d.strength}` : ''}
                {d.form ? <span className="text-ink-2"> · {d.form}</span> : null}
              </ChoiceChip>
            ))}
          </div>
        </div>
      ) : null}
      <fieldset>
        <legend className="mb-2 font-medium">{t('records.med.when')}</legend>
        <div className="grid grid-cols-3 gap-2">
          {SLOTS.map((s, i) => (
            <button
              key={s}
              type="button"
              aria-pressed={(parts[i] ?? 0) > 0}
              onClick={() => toggle(i)}
              className={cn(
                'press min-h-12 rounded-input border font-medium',
                (parts[i] ?? 0) > 0
                  ? 'inline-flex items-center justify-center gap-1 border-primary bg-primary text-on-primary'
                  : 'border-line-strong/60 bg-surface text-ink-2',
              )}
            >
              {(parts[i] ?? 0) > 0 ? <Check size={16} aria-hidden strokeWidth={2.5} /> : null}
              {t(`records.slot.${s}`)}
            </button>
          ))}
        </div>
        <TextField
          className="mt-3"
          label={t('records.med.pattern')}
          hint={t('records.med.patternHint')}
          inputMode="text"
          value={value.dosePattern ?? ''}
          onChange={(e) => onChange({ ...value, dosePattern: e.target.value })}
          onBlur={(e) => onChange({ ...value, dosePattern: localDigits(e.target.value) })}
        />
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-medium">{t('records.med.timing')}</legend>
        <div className="flex flex-wrap gap-2">
          {TIMINGS.map((x) => (
            <ChoiceChip key={x} selected={value.timing === x} onClick={() => onChange({ ...value, timing: x })}>
              {t(`records.timing.${x}`)}
            </ChoiceChip>
          ))}
        </div>
      </fieldset>
      <div className="space-y-3">
        <TextField
          label={t('records.med.days')}
          inputMode="numeric"
          disabled={value.isContinuing}
          value={value.durationDays ? String(value.durationDays) : ''}
          onChange={(e) => {
            const n = Number.parseInt(toLatinDigits(e.target.value), 10)
            onChange({ ...value, durationDays: Number.isFinite(n) ? n : null })
          }}
        />
        <Checkbox
          label={t('records.med.continue')}
          checked={value.isContinuing ?? false}
          onChange={(e) =>
            onChange({
              ...value,
              isContinuing: e.target.checked,
              durationDays: e.target.checked ? null : value.durationDays,
            })
          }
        />
      </div>
    </Card>
  )
}
