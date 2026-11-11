import type { RecordDetailsInput } from '../schemas/records'
import type { DrugDto, FileDto } from './records'

export type DrugSuggestion = DrugDto & { score: number }

export type DraftMedicine = NonNullable<RecordDetailsInput['medicines']>[number] & {
  confidence: number
  matched: boolean
  /** Picked from a close (not exact) name match: the user is asked to check it. */
  closeMatch?: boolean
  /** Not in the list before: found on MedEx and added (unverified). */
  addedOnline?: boolean
  /** Chosen from register candidates in the AI's second look at an unsure line: the user is asked to check it. */
  secondLook?: boolean
  suggestions: DrugSuggestion[]
}

export type DraftTest = NonNullable<RecordDetailsInput['tests']>[number] & {
  confidence: number
  testCode: string | null
  testName: { en: string; bn: string } | null
  flag: 'low' | 'normal' | 'high' | 'abnormal' | 'unknown'
  unitRecognised: boolean
}

export type ReviewDraft = {
  type: 'prescription' | 'test_report' | 'bill' | 'other'
  typeOverridden: boolean
  modelType: 'prescription' | 'test_report' | 'bill' | 'other'
  recordDate: string | null
  documentDateRaw: string | null
  title: string
  patientName: string | null
  doctorName: string | null
  doctorSpecialty: string | null
  facilityName: string | null
  /** Existing family directory entries the names matched (≥ 0.6). */
  doctorMatch: { id: string; name: string } | null
  facilityMatch: { id: string; name: string } | null
  complaints: string[]
  diagnoses: string[]
  advisedTests: string[]
  followUpText: string | null
  followUpDays: number | null
  followUpDate: string | null
  medicines: DraftMedicine[]
  tests: DraftTest[]
  bill: {
    vendor: string | null
    items: {
      description: string
      amount: number
      category: 'consultation' | 'tests' | 'medicine' | 'hospital' | 'other'
    }[]
    total: number | null
  } | null
  summary: string | null
  fieldConfidence: Record<string, number>
  checks: { path: string; kind: 'field' | 'medicine' | 'test' | 'unmatched' | 'close'; index?: number }[]
  warnings: {
    nameMismatch: { docName: string } | null
    allergies: { allergy: string; medicine: string; via: 'direct' | 'class'; className?: string }[]
    unreadable: string[]
    pagesNotRead: number
  }
}

export type ReviewDto = {
  recordId: string
  memberId: string
  status: 'processing' | 'needs_review' | 'failed' | 'file_only' | 'confirmed' | 'uploading'
  files: FileDto[]
  draft: ReviewDraft | null
  failureReason: string | null
  createdAt: string
}

export type SuggestedReminder = {
  kind: 'medicine' | 'follow_up'
  label: string
  prescriptionItemIndex?: number
  dosePattern?: string | null
  slots?: string[]
  start?: string
  end?: string | null
  at?: string
}

export type ConfirmResult = {
  recordId: string
  suggestedReminders: SuggestedReminder[]
  episodeSuggestions: { id: string; title: string }[]
}
