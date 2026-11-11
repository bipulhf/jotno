import { z } from 'zod'
import { RECORD_TYPES, type RecordType } from '../record-types'
import { isoDateSchema } from './common'

export { RECORD_TYPES, type RecordType }
export const UPLOAD_TYPE_HINTS = ['prescription', 'test_report', 'bill', 'other'] as const
export const RECORD_STATUSES = ['uploading', 'processing', 'needs_review', 'confirmed', 'failed', 'file_only'] as const
export type RecordStatus = (typeof RECORD_STATUSES)[number]
export const BILL_CATEGORIES = ['consultation', 'tests', 'medicine', 'hospital', 'other'] as const
export const CLAIM_STATUSES = ['none', 'claimable', 'claimed', 'reimbursed'] as const
export const MED_TIMINGS = ['before_meal', 'after_meal', 'with_meal', 'empty_stomach', 'bedtime', 'none'] as const
export const LAB_FLAGS = ['low', 'normal', 'high', 'abnormal', 'unknown'] as const

export const ALLOWED_UPLOAD_MIME = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const
export const MAX_FILE_BYTES = 20 * 1024 * 1024
export const MAX_PAGES = 20

const text = (max = 500) => z.string().trim().max(max)
const optText = (max = 500) => text(max).nullable().optional()
const money = z.number().min(0).max(100_000_000)

export const UploadInitInput = z.object({
  memberId: z.string().uuid(),
  grouping: z.enum(['one', 'separate']),
  typeHint: z.enum(UPLOAD_TYPE_HINTS).nullable().optional(),
  /** Set when the device already applied the scanner-style enhancement. */
  enhanced: z.boolean().default(false),
  files: z
    .array(
      z.object({
        name: z.string().min(1).max(200),
        size: z.number().int().positive().max(MAX_FILE_BYTES, 'FILE_TOO_LARGE'),
        mime: z.enum(ALLOWED_UPLOAD_MIME, { message: 'FILE_TYPE' }),
      }),
    )
    .min(1)
    .max(MAX_PAGES, 'TOO_MANY_PAGES'),
})
export type UploadInitInput = z.input<typeof UploadInitInput>

export const UploadCompleteInput = z.object({ recordIds: z.array(z.string().uuid()).min(1).max(MAX_PAGES) })

export const MedicineInput = z.object({
  rawText: text(300).min(1, 'VALIDATION_FAILED'),
  drugId: z.string().uuid().nullable().optional(),
  brand: optText(120),
  generic: optText(200),
  strength: optText(80),
  form: optText(40),
  dosePattern: optText(40),
  timing: z.enum(MED_TIMINGS).default('none'),
  durationDays: z.number().int().min(1).max(3650).nullable().optional(),
  isContinuing: z.boolean().default(false),
  instructions: optText(300),
})
export type MedicineInput = z.input<typeof MedicineInput>

export const LabResultInput = z.object({
  rawName: text(120).min(1, 'VALIDATION_FAILED'),
  panel: optText(80),
  valueText: text(80).min(1, 'VALIDATION_FAILED'),
  valueNumber: z.number().nullable().optional(),
  unit: optText(40),
  refLow: z.number().nullable().optional(),
  refHigh: z.number().nullable().optional(),
  refText: optText(80),
  flagText: optText(20),
  imagingFindings: optText(4000),
})
export type LabResultInput = z.input<typeof LabResultInput>

export const BillItemInput = z.object({
  description: text(200).min(1, 'VALIDATION_FAILED'),
  amount: money,
  category: z.enum(BILL_CATEGORIES).default('other'),
})

export const RecordDetailsInput = z.object({
  doctorName: optText(120),
  doctorSpecialty: optText(120),
  facilityName: optText(160),
  complaints: z.array(text(200)).max(30).default([]),
  diagnoses: z.array(text(200)).max(30).default([]),
  advisedTests: z.array(text(120)).max(30).default([]),
  followUpDays: z.number().int().min(1).max(730).nullable().optional(),
  followUpDate: isoDateSchema.nullable().optional(),
  followUpText: optText(200),
  medicines: z.array(MedicineInput).max(40).default([]),
  tests: z.array(LabResultInput).max(120).default([]),
  bill: z
    .object({
      vendor: optText(160),
      items: z.array(BillItemInput).max(100).default([]),
      total: money.nullable().optional(),
      claimStatus: z.enum(CLAIM_STATUSES).default('none'),
      reimbursedAmount: money.nullable().optional(),
    })
    .nullable()
    .optional(),
  summary: optText(4000),
})
export type RecordDetailsInput = z.input<typeof RecordDetailsInput>

export const ManualRecordInput = z.object({
  memberId: z.string().uuid(),
  type: z.enum(['prescription', 'test_report', 'bill', 'other']),
  title: optText(200),
  recordDate: isoDateSchema,
  notes: optText(4000),
  details: RecordDetailsInput.prefault({}),
})
export type ManualRecordInput = z.input<typeof ManualRecordInput>

export const PHARMACY_REASONS = ['fever', 'cough', 'cold', 'headache', 'stomach', 'pain', 'allergy', 'other'] as const
export const PharmacyEntryInput = z.object({
  memberId: z.string().uuid(),
  recordDate: isoDateSchema,
  medicines: z
    .array(z.object({ name: text(120).min(1, 'VALIDATION_FAILED'), drugId: z.string().uuid().nullable().optional() }))
    .min(1, 'VALIDATION_FAILED')
    .max(20),
  reasons: z.array(z.enum(PHARMACY_REASONS)).max(8).default([]),
  reasonText: optText(200),
})
export type PharmacyEntryInput = z.input<typeof PharmacyEntryInput>

export const VaccinationInput = z.object({
  memberId: z.string().uuid(),
  vaccineName: text(120).min(1, 'VALIDATION_FAILED'),
  vaccineCode: optText(40),
  doseNumber: z.number().int().min(1).max(10).default(1),
  givenOn: isoDateSchema,
  place: optText(160),
  nextDueOn: isoDateSchema.nullable().optional(),
  scheduleItemId: z.string().uuid().nullable().optional(),
})
export type VaccinationInput = z.input<typeof VaccinationInput>

export const RecordPatchInput = z
  .object({
    type: z.enum(['prescription', 'test_report', 'bill', 'other']),
    title: text(200),
    recordDate: isoDateSchema,
    notes: text(4000).nullable(),
    memberId: z.string().uuid(),
    visibility: z.enum(['family', 'private']),
    episodeId: z.string().uuid().nullable(),
    details: RecordDetailsInput,
    claimStatus: z.enum(CLAIM_STATUSES),
    reimbursedAmount: money.nullable(),
  })
  .partial()
export type RecordPatchInput = z.input<typeof RecordPatchInput>

export const EpisodeInput = z.object({
  memberId: z.string().uuid(),
  title: text(120).min(1, 'NAME_REQUIRED'),
  startDate: isoDateSchema,
  endDate: isoDateSchema.nullable().optional(),
  status: z.enum(['ongoing', 'resolved']).default('ongoing'),
  notes: optText(2000),
})
export const EpisodePatchInput = EpisodeInput.omit({ memberId: true }).partial()
export const EpisodeRecordsInput = z.object({ recordIds: z.array(z.string().uuid()).min(1).max(200) })

export const RecordListQuery = z.object({
  member: z.string().uuid().optional(),
  types: z
    .string()
    .optional()
    .transform((s) =>
      s ? s.split(',').filter((t): t is RecordType => (RECORD_TYPES as readonly string[]).includes(t)) : [],
    ),
  episode: z.string().uuid().optional(),
  /** Visits to one doctor or one hospital/lab (Doctors & hospitals page). */
  doctor: z.string().uuid().optional(),
  facility: z.string().uuid().optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

/** Auto title: "Prescription · Dr. Rahman · Medicine" (English parts; the UI localises the type word). */
export function autoTitle(parts: (string | null | undefined)[]): string {
  return parts
    .map((p) => p?.trim())
    .filter(Boolean)
    .join(' · ')
    .slice(0, 200)
}

export const ConfirmInput = z.object({
  memberId: z.string().uuid().optional(),
  type: z.enum(['prescription', 'test_report', 'bill', 'other']),
  recordDate: isoDateSchema,
  title: optText(200),
  notes: optText(4000),
  details: RecordDetailsInput.prefault({}),
})
export type ConfirmInput = z.input<typeof ConfirmInput>

const csvUuids = z
  .string()
  .optional()
  .transform((s) => (s ? s.split(',').filter((x) => /^[0-9a-f-]{36}$/i.test(x)) : []))

/** GET /search (05 §4). Filters come from the UI chips. */
export const SearchQuery = z.object({
  q: z.string().max(200).default(''),
  members: csvUuids,
  types: z
    .string()
    .optional()
    .transform((s) =>
      s ? s.split(',').filter((t): t is RecordType => (RECORD_TYPES as readonly string[]).includes(t)) : [],
    ),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  cursor: z.coerce.number().int().min(0).max(1000).default(0),
  limit: z.coerce.number().int().min(1).max(30).default(20),
})
export type SearchQuery = z.output<typeof SearchQuery>
