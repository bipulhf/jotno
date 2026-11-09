import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { families, members, users } from './identity'
import { drugs, labTests, vaccineScheduleItems } from './reference'

const ts = (name: string) => timestamp(name, { withTimezone: true })

export const RECORD_TYPES = ['prescription', 'test_report', 'bill', 'pharmacy_entry', 'vaccination', 'other'] as const
export const recordType = pgEnum('record_type', RECORD_TYPES)
export const recordStatus = pgEnum('record_status', [
  'uploading',
  'processing',
  'needs_review',
  'confirmed',
  'failed',
  'file_only',
])
export const visibilityEnum = pgEnum('visibility', ['family', 'private'])
export const recordSource = pgEnum('record_source', ['upload', 'manual'])
export const episodeStatus = pgEnum('episode_status', ['ongoing', 'resolved'])
export const facilityKind = pgEnum('facility_kind', ['hospital', 'diagnostic', 'clinic', 'pharmacy', 'other'])
export const medTiming = pgEnum('med_timing', [
  'before_meal',
  'after_meal',
  'with_meal',
  'empty_stomach',
  'bedtime',
  'none',
])
export const labFlag = pgEnum('lab_flag', ['low', 'normal', 'high', 'abnormal', 'unknown'])
export const billCategory = pgEnum('bill_category', ['consultation', 'tests', 'medicine', 'hospital', 'other'])
export const claimStatus = pgEnum('claim_status', ['none', 'claimable', 'claimed', 'reimbursed'])

const familyRef = () =>
  uuid('family_id')
    .notNull()
    .references(() => families.id, { onDelete: 'cascade' })
const memberRef = () =>
  uuid('member_id')
    .notNull()
    .references(() => members.id, { onDelete: 'cascade' })

export const doctors = pgTable(
  'doctors',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: familyRef(),
    name: text('name').notNull(),
    nameNormalized: text('name_normalized').notNull(),
    qualifications: text('qualifications'),
    specialty: text('specialty'),
    chamber: text('chamber'),
    phone: text('phone'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('doctors_family_idx').on(t.familyId),
    index('doctors_name_trgm').using('gin', sql`${t.nameNormalized} gin_trgm_ops`),
  ],
)

export const facilities = pgTable(
  'facilities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: familyRef(),
    name: text('name').notNull(),
    nameNormalized: text('name_normalized').notNull(),
    kind: facilityKind('kind').notNull().default('other'),
    address: text('address'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('facilities_family_idx').on(t.familyId)],
)

export const episodes = pgTable(
  'episodes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: familyRef(),
    memberId: memberRef(),
    title: text('title').notNull(),
    startDate: date('start_date').notNull(),
    endDate: date('end_date'),
    status: episodeStatus('status').notNull().default('ongoing'),
    notes: text('notes'),
    createdAt: ts('created_at').notNull().defaultNow(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [index('episodes_family_member_idx').on(t.familyId, t.memberId)],
)

export const records = pgTable(
  'records',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: familyRef(),
    memberId: memberRef(),
    type: recordType('type').notNull(),
    status: recordStatus('status').notNull(),
    visibility: visibilityEnum('visibility').notNull().default('family'),
    title: text('title').notNull().default(''),
    recordDate: date('record_date'),
    reason: text('reason'),
    episodeId: uuid('episode_id').references(() => episodes.id, { onDelete: 'set null' }),
    doctorId: uuid('doctor_id').references(() => doctors.id, { onDelete: 'set null' }),
    facilityId: uuid('facility_id').references(() => facilities.id, { onDelete: 'set null' }),
    source: recordSource('source').notNull(),
    typeHint: text('type_hint'),
    extraction: jsonb('extraction').$type<Record<string, unknown> | null>(),
    extractionMeta: jsonb('extraction_meta').$type<Record<string, unknown> | null>(),
    details: jsonb('details').$type<Record<string, unknown> | null>(),
    notes: text('notes'),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    confirmedAt: ts('confirmed_at'),
    confirmedByUserId: uuid('confirmed_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    fileBytes: bigint('file_bytes', { mode: 'number' }).notNull().default(0),
    createdAt: ts('created_at').notNull().defaultNow(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [
    index('records_family_member_date_idx').on(t.familyId, t.memberId, t.recordDate),
    index('records_family_status_idx').on(t.familyId, t.status),
    index('records_episode_idx').on(t.episodeId),
  ],
)

export const recordFiles = pgTable(
  'record_files',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    recordId: uuid('record_id')
      .notNull()
      .references(() => records.id, { onDelete: 'cascade' }),
    pageIndex: smallint('page_index').notNull(),
    originalName: text('original_name').notNull(),
    mime: text('mime').notNull(),
    originalKey: text('original_key').notNull(),
    previewKey: text('preview_key'),
    thumbKey: text('thumb_key'),
    width: integer('width'),
    height: integer('height'),
    bytesTotal: bigint('bytes_total', { mode: 'number' }).notNull().default(0),
    sha256: text('sha256'),
    /** 1-based page within a PDF original (rasterized pages share the original). */
    sourcePage: smallint('source_page'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('record_files_page_uq').on(t.recordId, t.pageIndex)],
)

const denorm = {
  familyId: familyRef(),
  memberId: memberRef(),
  visibility: visibilityEnum('visibility').notNull().default('family'),
}

export const prescriptionItems = pgTable(
  'prescription_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    recordId: uuid('record_id')
      .notNull()
      .references(() => records.id, { onDelete: 'cascade' }),
    ...denorm,
    drugId: uuid('drug_id').references(() => drugs.id, { onDelete: 'set null' }),
    rawText: text('raw_text').notNull(),
    brand: text('brand'),
    generic: text('generic'),
    strength: text('strength'),
    form: text('form'),
    dosePattern: text('dose_pattern'),
    slots: text('slots').array().notNull().default(sql`'{}'::text[]`),
    timing: medTiming('timing').notNull().default('none'),
    durationDays: integer('duration_days'),
    isContinuing: boolean('is_continuing').notNull().default(false),
    instructions: text('instructions'),
    startDate: date('start_date').notNull(),
    endDate: date('end_date'),
    stoppedOn: date('stopped_on'),
    position: smallint('position').notNull().default(0),
  },
  (t) => [
    index('prescription_items_member_idx').on(t.familyId, t.memberId),
    index('prescription_items_record_idx').on(t.recordId),
  ],
)

export const labResults = pgTable(
  'lab_results',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    recordId: uuid('record_id')
      .notNull()
      .references(() => records.id, { onDelete: 'cascade' }),
    ...denorm,
    testId: uuid('test_id').references(() => labTests.id, { onDelete: 'set null' }),
    rawName: text('raw_name').notNull(),
    panel: text('panel'),
    valueNum: numeric('value_num'),
    valueText: text('value_text'),
    unitRaw: text('unit_raw'),
    valueCanonical: numeric('value_canonical'),
    unitCanonical: text('unit_canonical'),
    refLow: numeric('ref_low'),
    refHigh: numeric('ref_high'),
    refText: text('ref_text'),
    flag: labFlag('flag').notNull().default('unknown'),
    measuredOn: date('measured_on').notNull(),
    imagingFindings: text('imaging_findings'),
    position: smallint('position').notNull().default(0),
  },
  (t) => [
    index('lab_results_member_test_idx').on(t.memberId, t.testId, t.measuredOn),
    index('lab_results_record_idx').on(t.recordId),
  ],
)

export const bills = pgTable('bills', {
  recordId: uuid('record_id')
    .primaryKey()
    .references(() => records.id, { onDelete: 'cascade' }),
  ...denorm,
  vendor: text('vendor'),
  totalAmount: numeric('total_amount', { precision: 12, scale: 2 }).notNull().default('0'),
  category: billCategory('category').notNull().default('other'),
  claimStatus: claimStatus('claim_status').notNull().default('none'),
  reimbursedAmount: numeric('reimbursed_amount', { precision: 12, scale: 2 }),
  billDate: date('bill_date'),
})

export const billItems = pgTable('bill_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  recordId: uuid('record_id')
    .notNull()
    .references(() => records.id, { onDelete: 'cascade' }),
  description: text('description').notNull(),
  category: billCategory('category').notNull().default('other'),
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  position: smallint('position').notNull().default(0),
})

export const followUps = pgTable('follow_ups', {
  id: uuid('id').primaryKey().defaultRandom(),
  recordId: uuid('record_id')
    .notNull()
    .references(() => records.id, { onDelete: 'cascade' }),
  memberId: memberRef(),
  familyId: familyRef(),
  dueDate: date('due_date').notNull(),
  note: text('note'),
  reminderId: uuid('reminder_id'),
})

export const vaccinations = pgTable(
  'vaccinations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    memberId: memberRef(),
    familyId: familyRef(),
    vaccineCode: text('vaccine_code').notNull(),
    vaccineName: text('vaccine_name').notNull(),
    doseNumber: smallint('dose_number').notNull().default(1),
    givenOn: date('given_on').notNull(),
    place: text('place'),
    recordId: uuid('record_id').references(() => records.id, { onDelete: 'cascade' }),
    scheduleItemId: uuid('schedule_item_id').references(() => vaccineScheduleItems.id, { onDelete: 'set null' }),
    nextDueOn: date('next_due_on'),
  },
  (t) => [index('vaccinations_member_idx').on(t.memberId)],
)
