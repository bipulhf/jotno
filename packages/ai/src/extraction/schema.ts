import { z } from 'zod'

/** Strict extraction output (05-ai-pipeline.md §1.3). Every field nullable rather than optional. */
const Conf = z.number().min(0).max(1)

export const DOCUMENT_TYPES = ['prescription', 'test_report', 'bill', 'other'] as const
export const MED_FORMS = [
  'tablet',
  'capsule',
  'syrup',
  'suspension',
  'injection',
  'drops',
  'cream',
  'ointment',
  'inhaler',
  'sachet',
  'other',
] as const
export const TIMINGS = ['before_meal', 'after_meal', 'with_meal', 'empty_stomach', 'bedtime', 'none'] as const
export const BILL_CATEGORIES = ['consultation', 'tests', 'medicine', 'hospital', 'other'] as const
export const FACILITY_KINDS = ['hospital', 'diagnostic', 'clinic', 'pharmacy', 'other'] as const

export const ExtractedMedicine = z.object({
  rawText: z.string(),
  brand: z.string().nullable(),
  genericGuess: z.string().nullable(),
  strength: z.string().nullable(),
  form: z.enum(MED_FORMS).nullable(),
  dosePattern: z.string().nullable(),
  timing: z.enum(TIMINGS).nullable(),
  durationText: z.string().nullable(),
  durationDays: z.number().int().nullable(),
  isContinuing: z.boolean(),
  instructions: z.string().nullable(),
  confidence: Conf,
})

export const ExtractedTest = z.object({
  panel: z.string().nullable(),
  rawName: z.string(),
  valueText: z.string(),
  valueNumber: z.number().nullable(),
  unit: z.string().nullable(),
  refRangeText: z.string().nullable(),
  refLow: z.number().nullable(),
  refHigh: z.number().nullable(),
  flagText: z.string().nullable(),
  confidence: Conf,
})

export const ExtractionResult = z.object({
  documentType: z.enum(DOCUMENT_TYPES),
  documentTypeConfidence: Conf,
  languages: z.array(z.enum(['bn', 'en'])),
  documentDate: z.string().nullable(),
  documentDateRaw: z.string().nullable(),
  patient: z.object({
    name: z.string().nullable(),
    ageText: z.string().nullable(),
    sex: z.enum(['male', 'female', 'other']).nullable(),
  }),
  doctor: z
    .object({
      name: z.string().nullable(),
      qualifications: z.string().nullable(),
      specialty: z.string().nullable(),
      chamber: z.string().nullable(),
      phone: z.string().nullable(),
    })
    .nullable(),
  facility: z
    .object({ name: z.string().nullable(), kind: z.enum(FACILITY_KINDS).nullable(), address: z.string().nullable() })
    .nullable(),
  complaints: z.array(z.string()),
  diagnoses: z.array(z.string()),
  medicines: z.array(ExtractedMedicine),
  advisedTests: z.array(z.string()),
  followUp: z
    .object({ text: z.string(), afterDays: z.number().int().nullable(), date: z.string().nullable() })
    .nullable(),
  tests: z.array(ExtractedTest),
  imaging: z.array(
    z.object({ modality: z.string(), findings: z.string().nullable(), impression: z.string().nullable() }),
  ),
  bill: z
    .object({
      vendor: z.string().nullable(),
      billDate: z.string().nullable(),
      items: z.array(z.object({ description: z.string(), amount: z.number(), category: z.enum(BILL_CATEGORIES) })),
      total: z.number().nullable(),
      currency: z.literal('BDT'),
    })
    .nullable(),
  otherSummary: z.string().nullable(),
  fieldConfidence: z.array(z.object({ path: z.string(), confidence: Conf })),
  unreadable: z.array(z.string()),
})

export type ExtractionResult = z.infer<typeof ExtractionResult>
export type ExtractedMedicine = z.infer<typeof ExtractedMedicine>
export type ExtractedTest = z.infer<typeof ExtractedTest>

/** An empty result to build fixtures and manual drafts from. */
export function emptyExtraction(type: ExtractionResult['documentType'] = 'other'): ExtractionResult {
  return {
    documentType: type,
    documentTypeConfidence: 0.5,
    languages: [],
    documentDate: null,
    documentDateRaw: null,
    patient: { name: null, ageText: null, sex: null },
    doctor: null,
    facility: null,
    complaints: [],
    diagnoses: [],
    medicines: [],
    advisedTests: [],
    followUp: null,
    tests: [],
    imaging: [],
    bill: null,
    otherSummary: null,
    fieldConfidence: [],
    unreadable: [],
  }
}
