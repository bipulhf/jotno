import { toLocalDate } from '@jotno/shared/dates'
import type { ReviewDraft } from '@jotno/shared/types/review'
import type { RecordFormState } from '~/features/records/RecordForm'

/** Draft from the AI → editable form state (same shape as manual entry). */
export function stateFromDraft(d: ReviewDraft | null, memberId: string): RecordFormState {
  return {
    memberId,
    type: d?.type ?? 'other',
    title: d?.title ?? '',
    recordDate: d?.recordDate ?? toLocalDate(new Date()),
    notes: '',
    doctorName: d?.doctorName ?? '',
    doctorSpecialty: d?.doctorSpecialty ?? '',
    facilityName: d?.facilityName ?? '',
    complaints: (d?.complaints ?? []).join('\n'),
    diagnoses: (d?.diagnoses ?? []).join('\n'),
    advisedTests: (d?.advisedTests ?? []).join('\n'),
    followUpDays: d?.followUpDays ? String(d.followUpDays) : '',
    followUpDate: d?.followUpDate ?? null,
    medicines: (d?.medicines ?? []).map((m) => ({ ...m })),
    tests: (d?.tests ?? []).map((x) => ({ ...x })),
    billItems: (d?.bill?.items ?? []).map((i) => ({ ...i })),
    claimStatus: 'none',
    summary: d?.summary ?? '',
  }
}
