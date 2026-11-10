import { CLAIM_STATUSES } from '@jotno/shared/schemas/records'
import { Plus } from 'lucide-react'
import { Button } from '~/components/ui/Button'
import { ChipGroup } from '~/components/ui/ChipGroup'
import { TagInput } from '~/components/ui/TagInput'
import { TextArea } from '~/components/ui/TextArea'
import { TextField } from '~/components/ui/TextField'
import { useT } from '~/i18n/context'
import { MedicineEditor } from './MedicineEditor'
import type { RecordFormState } from './RecordForm'
import { BillItemsEditor, LabRowsEditor } from './RowEditors'

/**
 * Type-specific record fields shared by manual entry, edit and the AI review screen.
 * `needsCheck(path)` highlights low-confidence items (review screen).
 */
export function RecordFields({
  state: s,
  set,
  needsCheck,
}: {
  state: RecordFormState
  set: <K extends keyof RecordFormState>(k: K, v: RecordFormState[K]) => void
  needsCheck?: ((path: string) => boolean) | undefined
}) {
  const t = useT()
  const type = s.type
  return (
    <>
      {type === 'prescription' ? (
        <>
          <TextField
            label={t('records.doctor')}
            value={s.doctorName}
            onChange={(e) => set('doctorName', e.target.value)}
          />
          <TextField
            label={t('records.specialty')}
            optionalLabel={t('common.optional')}
            value={s.doctorSpecialty}
            onChange={(e) => set('doctorSpecialty', e.target.value)}
          />
          <TextField
            label={t('records.facility')}
            optionalLabel={t('common.optional')}
            value={s.facilityName}
            onChange={(e) => set('facilityName', e.target.value)}
          />
          <TagInput
            label={t('records.complaints')}
            optionalLabel={t('common.optional')}
            value={s.complaints}
            onChange={(v) => set('complaints', v)}
          />
          <TagInput
            label={t('records.diagnoses')}
            optionalLabel={t('common.optional')}
            value={s.diagnoses}
            onChange={(v) => set('diagnoses', v)}
          />
          <section className="space-y-3 @3xl:col-span-2">
            <h2 className="text-md font-semibold">{t('records.medicines')}</h2>
            {s.medicines.map((m, i) => (
              <MedicineEditor
                needsCheck={needsCheck?.(`medicines.${i}`)}
                // biome-ignore lint/suspicious/noArrayIndexKey: positional rows while editing
                key={i}
                index={i}
                value={m}
                onChange={(nm) =>
                  set(
                    'medicines',
                    s.medicines.map((x, j) => (j === i ? nm : x)),
                  )
                }
                onRemove={() =>
                  set(
                    'medicines',
                    s.medicines.filter((_, j) => j !== i),
                  )
                }
              />
            ))}
            <Button
              variant="secondary"
              size="sm"
              icon={<Plus size={18} aria-hidden />}
              onClick={() => set('medicines', [...s.medicines, { rawText: '', timing: 'none', isContinuing: false }])}
            >
              {t('records.med.add')}
            </Button>
          </section>
          <TagInput
            label={t('records.advisedTests')}
            optionalLabel={t('common.optional')}
            value={s.advisedTests}
            onChange={(v) => set('advisedTests', v)}
          />
          <TextField
            label={t('records.followUpDays')}
            optionalLabel={t('common.optional')}
            hint={t('records.followUpHint')}
            inputMode="numeric"
            value={s.followUpDays}
            onChange={(e) => set('followUpDays', e.target.value)}
          />
        </>
      ) : null}
      {type === 'test_report' ? (
        <>
          <TextField
            label={t('records.lab')}
            optionalLabel={t('common.optional')}
            value={s.facilityName}
            onChange={(e) => set('facilityName', e.target.value)}
          />
          <TextField
            label={t('records.referredBy')}
            optionalLabel={t('common.optional')}
            value={s.doctorName}
            onChange={(e) => set('doctorName', e.target.value)}
          />
          <div className="@3xl:col-span-2">
            <LabRowsEditor value={s.tests} onChange={(v) => set('tests', v)} />
          </div>
          <TextArea
            className="@3xl:col-span-2"
            label={t('records.findings')}
            optionalLabel={t('common.optional')}
            value={s.summary}
            onChange={(e) => set('summary', e.target.value)}
          />
        </>
      ) : null}
      {type === 'bill' ? (
        <>
          <TextField
            label={t('records.vendor')}
            value={s.facilityName}
            onChange={(e) => set('facilityName', e.target.value)}
          />
          <div className="@3xl:col-span-2">
            <BillItemsEditor value={s.billItems} onChange={(v) => set('billItems', v)} />
          </div>
          <ChipGroup
            label={t('records.claim')}
            value={s.claimStatus}
            allowDeselect={false}
            onChange={(c) => c && set('claimStatus', c)}
            options={CLAIM_STATUSES.map((c) => ({ value: c, label: t(`records.claimStatus.${c}`) }))}
          />
        </>
      ) : null}
      {type === 'other' ? (
        <TextArea
          className="@3xl:col-span-2"
          label={t('records.summary')}
          value={s.summary}
          rows={5}
          onChange={(e) => set('summary', e.target.value)}
        />
      ) : null}
    </>
  )
}
