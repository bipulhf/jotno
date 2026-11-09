import type { Allergy } from '@jotno/shared/types/api'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { ChipGroup } from '~/components/ui/ChipGroup'
import { IconButton } from '~/components/ui/IconButton'
import { TextField } from '~/components/ui/TextField'
import { useT } from '~/i18n/context'

/** List editor for allergies: name, severity, optional reaction. */
export function AllergyEditor({ value, onChange }: { value: Allergy[]; onChange: (v: Allergy[]) => void }) {
  const t = useT()
  const set = (i: number, patch: Partial<Allergy>) => onChange(value.map((a, j) => (j === i ? { ...a, ...patch } : a)))
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-md font-semibold">{t('family.allergies')}</legend>
      {value.map((a, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional while editing
        <Card key={i} className="space-y-3 p-3">
          <div className="flex items-end gap-2">
            <TextField
              className="flex-1"
              label={t('family.allergyName')}
              value={a.name}
              onChange={(e) => set(i, { name: e.target.value })}
            />
            <IconButton
              label={t('family.removeAllergy', { name: a.name || '' })}
              icon={<Trash2 size={20} aria-hidden />}
              onClick={() => onChange(value.filter((_, j) => j !== i))}
            />
          </div>
          <ChipGroup
            label={t('family.severityLabel')}
            value={a.severity}
            allowDeselect={false}
            onChange={(s) => s && set(i, { severity: s })}
            options={(['mild', 'moderate', 'severe'] as const).map((s) => ({
              value: s,
              label: t(`family.severity.${s}`),
            }))}
          />
          <TextField
            label={t('family.reaction')}
            optionalLabel={t('common.optional')}
            value={a.reaction ?? ''}
            onChange={(e) => set(i, { reaction: e.target.value || null })}
          />
        </Card>
      ))}
      <Button
        variant="secondary"
        size="sm"
        icon={<Plus size={18} aria-hidden />}
        onClick={() => onChange([...value, { name: '', severity: 'moderate', reaction: null }])}
      >
        {t('family.addAllergy')}
      </Button>
    </fieldset>
  )
}
