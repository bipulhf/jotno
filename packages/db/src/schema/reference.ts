import { sql } from 'drizzle-orm'
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

export const labValueType = pgEnum('lab_value_type', ['numeric', 'qualitative'])

export const drugs = pgTable(
  'drugs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    brandName: text('brand_name').notNull(),
    genericName: text('generic_name').notNull(),
    strength: text('strength'),
    form: text('form'),
    manufacturer: text('manufacturer'),
    aliases: text('aliases').array().notNull().default(sql`'{}'::text[]`),
    verified: boolean('verified').notNull().default(false),
    source: text('source').notNull().default('manual'),
    /** DGDA registration (DAR) number: stable key for refreshing from the regulator's export. */
    registrationNo: text('registration_no'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('drugs_brand_trgm').using('gin', sql`lower(${t.brandName}) gin_trgm_ops`),
    index('drugs_generic_trgm').using('gin', sql`lower(${t.genericName}) gin_trgm_ops`),
    index('drugs_aliases_gin').using('gin', t.aliases),
    uniqueIndex('drugs_registration_no').on(t.registrationNo),
  ],
)

export type LabConversion = { from: string; factor: number; offset: number }

export const labTests = pgTable(
  'lab_tests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: text('code').notNull(),
    nameEn: text('name_en').notNull(),
    nameBn: text('name_bn').notNull(),
    category: text('category').notNull(),
    aliases: text('aliases').array().notNull().default(sql`'{}'::text[]`),
    canonicalUnit: text('canonical_unit').notNull().default(''),
    conversions: jsonb('conversions').$type<LabConversion[]>().notNull().default(sql`'[]'::jsonb`),
    valueType: labValueType('value_type').notNull().default('numeric'),
  },
  (t) => [uniqueIndex('lab_tests_code_uq').on(t.code)],
)

export const vaccineScheduleItems = pgTable(
  'vaccine_schedule_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    program: text('program').notNull().default('BD_EPI'),
    vaccineCode: text('vaccine_code').notNull(),
    doseNumber: smallint('dose_number').notNull(),
    labelEn: text('label_en').notNull(),
    labelBn: text('label_bn').notNull(),
    dueAgeDays: integer('due_age_days').notNull(),
    notes: text('notes'),
  },
  (t) => [uniqueIndex('vaccine_schedule_uq').on(t.program, t.vaccineCode, t.doseNumber)],
)

/**
 * Lab test names seen in reports that didn't map to a catalogue test, with how often (01 §14).
 * Filled by a job from `lab_results`, so the admin panel reads only names and counts — never results.
 */
export const labNameStats = pgTable('lab_name_stats', {
  rawName: text('raw_name').primaryKey(),
  count: integer('count').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})
