import type { RecordStatus, RecordType } from '../schemas/records'

export type FileDto = {
  id: string
  pageIndex: number
  mime: string
  width: number | null
  height: number | null
  ready: boolean
}

export type RecordSummaryDto = {
  id: string
  memberId: string
  type: RecordType
  status: RecordStatus
  visibility: 'family' | 'private'
  title: string
  recordDate: string | null
  episode: { id: string; title: string } | null
  doctorName: string | null
  facilityName: string | null
  pageCount: number
  thumbFileId: string | null
  isImaging: boolean
  createdAt: string
}

export type MedicineDto = {
  id: string
  rawText: string
  brand: string | null
  generic: string | null
  strength: string | null
  form: string | null
  dosePattern: string | null
  timing: string
  durationDays: number | null
  isContinuing: boolean
  instructions: string | null
  startDate: string
  endDate: string | null
  stoppedOn: string | null
}

export type LabResultDto = {
  id: string
  rawName: string
  testCode: string | null
  testName: { en: string; bn: string } | null
  panel: string | null
  valueNum: number | null
  valueText: string | null
  unitRaw: string | null
  valueCanonical: number | null
  unitCanonical: string | null
  refLow: number | null
  refHigh: number | null
  refText: string | null
  flag: 'low' | 'normal' | 'high' | 'abnormal' | 'unknown'
  imagingFindings: string | null
}

export type BillDto = {
  vendor: string | null
  total: number
  category: string
  claimStatus: 'none' | 'claimable' | 'claimed' | 'reimbursed'
  reimbursedAmount: number | null
  items: { id: string; description: string; category: string; amount: number }[]
}

export type RecordDetailDto = RecordSummaryDto & {
  notes: string | null
  reason: string | null
  canEdit: boolean
  canSetPrivate: boolean
  files: FileDto[]
  doctor: { id: string; name: string; specialty: string | null } | null
  facility: { id: string; name: string } | null
  details: {
    complaints: string[]
    diagnoses: string[]
    advisedTests: string[]
    followUp: { text: string | null; dueDate: string | null } | null
    summary: string | null
  }
  medicines: MedicineDto[]
  tests: LabResultDto[]
  bill: BillDto | null
  vaccination: {
    vaccineName: string
    doseNumber: number
    givenOn: string
    place: string | null
    nextDueOn: string | null
  } | null
  extractionMeta: Record<string, unknown> | null
}

export type EpisodeDto = {
  id: string
  memberId: string
  title: string
  startDate: string
  endDate: string | null
  status: 'ongoing' | 'resolved'
  notes: string | null
  recordCount: number
  totalCost: number
}

export type UploadInitResult = {
  records: {
    recordId: string
    files: { fileId: string; name: string; putUrl: string; headers: Record<string, string> }[]
  }[]
}

export type DrugDto = {
  id: string
  brandName: string
  genericName: string
  strength: string | null
  form: string | null
  manufacturer?: string | null
  /** Price of one unit (tablet, bottle) in BDT, when known. */
  unitPrice?: number | null
  /** Pack sizes and prices as the source writes them. */
  packageInfo?: string | null
}

export type UsageDto = {
  storageBytes: number
  storageLimitBytes: number
  members: number
  membersLimit: number
  aiUploads: number
  aiUploadsLimit: number
  aiQuestions: number
  aiQuestionsLimit: number
  /** Whether the AI allowances renew each month or are once for the plan's lifetime (no reset). */
  quotaPeriod: 'month' | 'lifetime'
  period: string
  resetsAt: string | null
}

export type SearchHitDto = RecordSummaryDto & {
  /** Best-matching line of the record's text (no markup; highlight `terms` client-side). */
  snippet: string | null
}

export type SearchResultDto = { items: SearchHitDto[]; terms: string[]; nextCursor: number | null }
