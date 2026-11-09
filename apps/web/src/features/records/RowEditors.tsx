import { toLatinDigits } from '@jotno/shared/digits'
import { BILL_CATEGORIES, type LabResultInput } from '@jotno/shared/schemas/records'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { ChipGroup } from '~/components/ui/ChipGroup'
import { IconButton } from '~/components/ui/IconButton'
import { TextField } from '~/components/ui/TextField'
import { useT } from '~/i18n/context'

const numOrNull = (s: string) => {
  const n = Number.parseFloat(toLatinDigits(s).replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

export type BillItemDraft = { description: string; amount: number; category: (typeof BILL_CATEGORIES)[number] }

/** Test result rows: name, value, unit, reference range. */
export function LabRowsEditor({
  value,
  onChange,
}: {
  value: LabResultInput[]
  onChange: (v: LabResultInput[]) => void
}) {
  const t = useT()
  const set = (i: number, p: Partial<LabResultInput>) => onChange(value.map((r, j) => (j === i ? { ...r, ...p } : r)))
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-md font-semibold">{t('records.tests')}</legend>
      {value.map((r, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: positional rows while editing
        <Card key={i} className="space-y-3 p-3">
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
        </Card>
      ))}
      <Button
        variant="secondary"
        size="sm"
        icon={<Plus size={18} aria-hidden />}
        onClick={() => onChange([...value, { rawName: '', valueText: '' }])}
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
