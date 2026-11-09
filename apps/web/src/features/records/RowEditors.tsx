import { toLatinDigits } from '@jotno/shared/digits'
import { BILL_CATEGORIES, type LabResultInput } from '@jotno/shared/schemas/records'
import { ChevronDown, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { ChipGroup } from '~/components/ui/ChipGroup'
import { type Flag, FlagPill } from '~/components/ui/FlagPill'
import { IconButton } from '~/components/ui/IconButton'
import { TextField } from '~/components/ui/TextField'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'

const numOrNull = (s: string) => {
  const n = Number.parseFloat(toLatinDigits(s).replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

export type BillItemDraft = { description: string; amount: number; category: (typeof BILL_CATEGORIES)[number] }

/** high / low against the reference range; null when it can't be told. */
export function labFlag(r: Pick<LabResultInput, 'valueNumber' | 'refLow' | 'refHigh'>): Flag | null {
  const v = r.valueNumber
  if (v === null || v === undefined) return null
  if (r.refHigh !== null && r.refHigh !== undefined && v > r.refHigh) return 'high'
  if (r.refLow !== null && r.refLow !== undefined && v < r.refLow) return 'low'
  if ((r.refLow ?? null) === null && (r.refHigh ?? null) === null) return null
  return 'normal'
}

/**
 * Test result rows as a compact list (name · value unit · flag); tapping a row opens its fields.
 * New and empty rows start open. A 25-row CBC stays scannable on a phone.
 */
export function LabRowsEditor({
  value,
  onChange,
}: {
  value: LabResultInput[]
  onChange: (v: LabResultInput[]) => void
}) {
  const t = useT()
  const [open, setOpen] = useState<Set<number>>(
    () => new Set(value.flatMap((r, i) => (r.rawName && r.valueText ? [] : [i]))),
  )
  const toggle = (i: number) =>
    setOpen((o) => {
      const n = new Set(o)
      if (n.has(i)) n.delete(i)
      else n.add(i)
      return n
    })
  const set = (i: number, p: Partial<LabResultInput>) => onChange(value.map((r, j) => (j === i ? { ...r, ...p } : r)))
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-md font-semibold">{t('records.tests')}</legend>
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {value.map((r, i) => {
          const flag = labFlag(r)
          const expanded = open.has(i)
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: positional rows while editing
            <li key={i} data-testid={`test-${i}`}>
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => toggle(i)}
                className="press flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left"
              >
                <span className="min-w-0 flex-1 font-semibold break-words">{r.rawName || t('records.test.new')}</span>
                <span className="tabular shrink-0 font-semibold">
                  {r.valueText} {r.unit ?? ''}
                </span>
                {flag && flag !== 'normal' ? <FlagPill flag={flag} className="shrink-0" /> : null}
                <ChevronDown
                  size={20}
                  aria-hidden
                  className={cn('shrink-0 text-ink-2 transition-transform', expanded && 'rotate-180')}
                />
              </button>
              {expanded ? (
                <div className="space-y-3 border-t border-line bg-sunken/40 p-3">
                  <div className="flex items-end gap-2">
                    <TextField
                      className="flex-1"
                      label={t('records.test.name')}
                      value={r.rawName}
                      onChange={(e) => set(i, { rawName: e.target.value })}
                    />
                    <IconButton
                      label={t('records.test.remove', { n: i + 1 })}
                      icon={<Trash2 size={20} aria-hidden />}
                      onClick={() => onChange(value.filter((_, j) => j !== i))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <TextField
                      label={t('records.test.value')}
                      inputMode="decimal"
                      value={r.valueText}
                      onChange={(e) => set(i, { valueText: e.target.value, valueNumber: numOrNull(e.target.value) })}
                    />
                    <TextField
                      label={t('records.test.unit')}
                      value={r.unit ?? ''}
                      onChange={(e) => set(i, { unit: e.target.value || null })}
                    />
                    <TextField
                      label={t('records.test.refLow')}
                      inputMode="decimal"
                      value={r.refLow ?? ''}
                      onChange={(e) => set(i, { refLow: numOrNull(e.target.value) })}
                    />
                    <TextField
                      label={t('records.test.refHigh')}
                      inputMode="decimal"
                      value={r.refHigh ?? ''}
                      onChange={(e) => set(i, { refHigh: numOrNull(e.target.value) })}
                    />
                  </div>
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
      <Button
        variant="secondary"
        size="sm"
        icon={<Plus size={18} aria-hidden />}
        onClick={() => {
          setOpen((o) => new Set(o).add(value.length))
          onChange([...value, { rawName: '', valueText: '' }])
        }}
      >
        {t('records.test.add')}
      </Button>
    </fieldset>
  )
}

/** Bill items: description, amount (৳), category. */
export function BillItemsEditor({
  value,
  onChange,
}: {
  value: BillItemDraft[]
  onChange: (v: BillItemDraft[]) => void
}) {
  const t = useT()
  const set = (i: number, p: Partial<BillItemDraft>) => onChange(value.map((r, j) => (j === i ? { ...r, ...p } : r)))
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-md font-semibold">{t('records.bill.items')}</legend>
      {value.map((r, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: positional rows while editing
        <Card key={i} className="space-y-3 p-3">
          <div className="flex items-end gap-2">
            <TextField
              className="flex-1"
              label={t('records.bill.item')}
              value={r.description}
              onChange={(e) => set(i, { description: e.target.value })}
            />
            <IconButton
              label={t('records.bill.remove', { n: i + 1 })}
              icon={<Trash2 size={20} aria-hidden />}
              onClick={() => onChange(value.filter((_, j) => j !== i))}
            />
          </div>
          <TextField
            label={t('records.bill.amount')}
            inputMode="decimal"
            value={r.amount ? String(r.amount) : ''}
            onChange={(e) => set(i, { amount: numOrNull(e.target.value) ?? 0 })}
          />
          <ChipGroup
            label={t('records.bill.category')}
            value={r.category}
            allowDeselect={false}
            onChange={(c) => c && set(i, { category: c })}
            options={BILL_CATEGORIES.map((c) => ({ value: c, label: t(`records.billCategory.${c}`) }))}
          />
        </Card>
      ))}
      <Button
        variant="secondary"
        size="sm"
        icon={<Plus size={18} aria-hidden />}
        onClick={() => onChange([...value, { description: '', amount: 0, category: 'other' }])}
      >
        {t('records.bill.add')}
      </Button>
    </fieldset>
  )
}
