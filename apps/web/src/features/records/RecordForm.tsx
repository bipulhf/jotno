import { toLocalDate } from '@jotno/shared/dates'
import { toLatinDigits } from '@jotno/shared/digits'
import { CLAIM_STATUSES, type LabResultInput, type RecordDetailsInput } from '@jotno/shared/schemas/records'
import type { FamilyDto } from '@jotno/shared/types/api'
import type { RecordDetailDto } from '@jotno/shared/types/records'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '~/components/ui/Button'
import { ChipGroup } from '~/components/ui/ChipGroup'
import { DateField } from '~/components/ui/DateField'
import { MemberStrip } from '~/components/ui/MemberStrip'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { TextArea } from '~/components/ui/TextArea'
import { TextField } from '~/components/ui/TextField'
import { useT } from '~/i18n/context'
import { type MedicineDraft, MedicineEditor } from './MedicineEditor'
import { type BillItemDraft, BillItemsEditor, LabRowsEditor } from './RowEditors'

export type RecordFormType = 'prescription' | 'test_report' | 'bill' | 'other'
export type RecordFormValues = {
  memberId: string
  type: RecordFormType
  title: string
  recordDate: string
  notes: string
  details: RecordDetailsInput
}

const lines = (s: string) =>
  s
    .split(/\n|,/)
    .map((x) => x.trim())
    .filter(Boolean)

/** Initial state from an existing record (edit) or empty (manual entry). */
export function initialFromRecord(r: RecordDetailDto | null, memberId: string, type: RecordFormType) {
  return {
    memberId: r?.memberId ?? memberId,
    title: r?.title ?? '',
    recordDate: r?.recordDate ?? toLocalDate(new Date()),
    notes: r?.notes ?? '',
    doctorName: r?.doctor?.name ?? '',
    doctorSpecialty: r?.doctor?.specialty ?? '',
    facilityName: r?.facility?.name ?? r?.bill?.vendor ?? '',
    complaints: (r?.details.complaints ?? []).join('\n'),
    diagnoses: (r?.details.diagnoses ?? []).join('\n'),
    advisedTests: (r?.details.advisedTests ?? []).join('\n'),
    followUpDays: '',
    followUpDate: r?.details.followUp?.dueDate ?? null,
    medicines: (r?.medicines ?? []).map<MedicineDraft>((m) => ({
      rawText: m.rawText,
      brand: m.brand,
      generic: m.generic,
      strength: m.strength,
      form: m.form,
      dosePattern: m.dosePattern,
      timing: m.timing as MedicineDraft['timing'],
      durationDays: m.durationDays,
      isContinuing: m.isContinuing,
      instructions: m.instructions,
    })),
    tests: (r?.tests ?? []).map<LabResultInput>((x) => ({
      rawName: x.rawName,
      panel: x.panel,
      valueText: x.valueText ?? String(x.valueNum ?? ''),
      valueNumber: x.valueNum,
      unit: x.unitRaw,
      refLow: x.refLow,
      refHigh: x.refHigh,
      refText: x.refText,
      imagingFindings: x.imagingFindings,
    })),
    billItems: (r?.bill?.items ?? []).map<BillItemDraft>((i) => ({
      description: i.description,
      amount: i.amount,
      category: i.category as BillItemDraft['category'],
    })),
    claimStatus: (r?.bill?.claimStatus ?? 'none') as (typeof CLAIM_STATUSES)[number],
    summary: r?.details.summary ?? '',
    type,
  }
}

export function RecordForm({
  family,
  initial,
  submitLabel,
  onSubmit,
  lockMember = false,
}: {
  family: FamilyDto
  initial: ReturnType<typeof initialFromRecord>
  submitLabel: string
  onSubmit: (v: RecordFormValues) => Promise<void>
  lockMember?: boolean
}) {
  const t = useT()
  const [s, setS] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof typeof s>(k: K, v: (typeof s)[K]) => setS((x) => ({ ...x, [k]: v }))
  const type = s.type

  const submit = async () => {
    setBusy(true)
    setError(null)
    const fu = Number.parseInt(toLatinDigits(s.followUpDays), 10)
    const details: RecordDetailsInput = {
      doctorName: s.doctorName.trim() || null,
      doctorSpecialty: s.doctorSpecialty.trim() || null,
      facilityName: s.facilityName.trim() || null,
      complaints: lines(s.complaints),
      diagnoses: lines(s.diagnoses),
      advisedTests: lines(s.advisedTests),
      followUpDays: Number.isFinite(fu) ? fu : null,
      followUpDate: Number.isFinite(fu) ? null : s.followUpDate,
      medicines: type === 'prescription' ? s.medicines.filter((m) => m.rawText.trim()) : [],
      tests: type === 'test_report' ? s.tests.filter((x) => x.rawName.trim() && x.valueText.trim()) : [],
      bill:
        type === 'bill'
          ? {
              vendor: s.facilityName.trim() || null,
              items: s.billItems.filter((i) => i.description.trim()),
              claimStatus: s.claimStatus,
            }
          : null,
      summary: s.summary.trim() || null,
    }
    try {
      await onSubmit({
        memberId: s.memberId,
        type,
        title: s.title.trim(),
        recordDate: s.recordDate,
        notes: s.notes.trim(),
        details,
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-5">
      {lockMember ? null : (
        <div>
          <p className="mb-1 font-medium">{t('add.forWhom')}</p>
          <MemberStrip
            label={t('add.forWhom')}
            allowEveryone={false}
            members={family.members.map((m) => ({
              id: m.id,
              name: m.name,
              colorIndex: m.colorIndex,
              photoUrl: m.photoUrl,
            }))}
            value={s.memberId}
            onChange={(id) => id && set('memberId', id)}
          />
        </div>
      )}
      <DateField
        label={t('records.date')}
        value={s.recordDate}
        onChange={(v) => v && set('recordDate', v)}
        quickChips
        max={toLocalDate(new Date())}
      />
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
          <TextArea
            label={t('records.complaints')}
            optionalLabel={t('common.optional')}
            hint={t('records.onePerLine')}
            value={s.complaints}
            onChange={(e) => set('complaints', e.target.value)}
          />
          <TextArea
            label={t('records.diagnoses')}
            optionalLabel={t('common.optional')}
            value={s.diagnoses}
            onChange={(e) => set('diagnoses', e.target.value)}
          />
          <section className="space-y-3">
            <h2 className="text-md font-semibold">{t('records.medicines')}</h2>
            {s.medicines.map((m, i) => (
              <MedicineEditor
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
          <TextArea
            label={t('records.advisedTests')}
            optionalLabel={t('common.optional')}
            value={s.advisedTests}
            onChange={(e) => set('advisedTests', e.target.value)}
          />
          <TextField
            label={t('records.followUpDays')}
            optionalLabel={t('common.optional')}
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
          <LabRowsEditor value={s.tests} onChange={(v) => set('tests', v)} />
          <TextArea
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
          <BillItemsEditor value={s.billItems} onChange={(v) => set('billItems', v)} />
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
          label={t('records.summary')}
          value={s.summary}
          rows={5}
          onChange={(e) => set('summary', e.target.value)}
        />
      ) : null}
      <TextField
        label={t('records.title')}
        optionalLabel={t('common.optional')}
        hint={t('records.titleHint')}
        value={s.title}
        onChange={(e) => set('title', e.target.value)}
      />
      <TextArea
        label={t('records.notes')}
        optionalLabel={t('common.optional')}
        value={s.notes}
        onChange={(e) => set('notes', e.target.value)}
      />
      {error ? (
        <p role="alert" className="font-medium text-high">
          {error}
        </p>
      ) : null}
      <StickyActionsSpacer />
      <StickyActions>
        <Button block loading={busy} loadingLabel={t('action.saving')} onClick={submit}>
          {submitLabel}
        </Button>
      </StickyActions>
    </div>
  )
}
