import { toLocalDate } from '@jotno/shared/dates'
import { toLatinDigits } from '@jotno/shared/digits'
import type { CLAIM_STATUSES, LabResultInput, RecordDetailsInput } from '@jotno/shared/schemas/records'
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
import { RecordFields } from './RecordFields'
import type { BillItemDraft } from './RowEditors'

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
export type RecordFormState = ReturnType<typeof initialFromRecord>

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

/** Form state → API `details` payload (shared by manual entry, edit and review confirm). */
export function stateToDetails(s: RecordFormState): RecordDetailsInput {
  const type = s.type
  const fu = Number.parseInt(toLatinDigits(s.followUpDays), 10)
  return {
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
    const details = stateToDetails(s)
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
    // two columns once the form has room (container query, so it also works inside narrower panes)
    <div className="@container w-full px-4 py-5 md:px-6 lg:px-8">
      <div className="grid gap-6 @3xl:grid-cols-2 @3xl:gap-x-8">
        {lockMember ? null : (
          <div className="@3xl:col-span-2">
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
        <RecordFields state={s} set={set} />
        <TextField
          label={t('records.title')}
          optionalLabel={t('common.optional')}
          hint={t('records.titleHint')}
          value={s.title}
          onChange={(e) => set('title', e.target.value)}
        />
        <TextArea
          className="@3xl:col-span-2"
          label={t('records.notes')}
          optionalLabel={t('common.optional')}
          value={s.notes}
          onChange={(e) => set('notes', e.target.value)}
        />
        {error ? (
          <p role="alert" className="font-medium text-high @3xl:col-span-2">
            {error}
          </p>
        ) : null}
      </div>
      <StickyActionsSpacer />
      <StickyActions className="md:max-w-sm">
        <Button block loading={busy} loadingLabel={t('action.saving')} onClick={submit}>
          {submitLabel}
        </Button>
      </StickyActions>
    </div>
  )
}
