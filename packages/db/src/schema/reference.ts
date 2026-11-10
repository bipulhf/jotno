import { sql } from 'drizzle-orm'
import {
  boolean,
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

export const labValueType = pgEnum('lab_value_type', ['numeric', 'qualitative'])

export type MonographSection = { title: string; body: string }

/**
 * One generic (active ingredient set) with its prescribing information, stored once and shared by every
 * brand of it (DrugX `generic_id`).
 */
export const drugGenerics = pgTable(
  'drug_generics',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** DrugX generic id: stable key for refreshing. */
    externalId: text('external_id').notNull(),
    name: text('name').notNull(),
    therapeuticClass: text('therapeutic_class'),
    /** Monograph sections in source order (indications, dosage, side effects, …), plain text. */
    sections: jsonb('sections').$type<MonographSection[]>().notNull().default(sql`'[]'::jsonb`),
    monographUrl: text('monograph_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('drug_generics_external_id').on(t.externalId)],
)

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
    /** DrugX brand id: stable key for refreshing from the DrugX dataset. */
    externalId: text('external_id'),
    genericRef: uuid('generic_ref').references(() => drugGenerics.id, { onDelete: 'set null' }),
    /** Price of one unit (tablet, bottle, vial) in BDT, when known. */
    unitPrice: numeric('unit_price', { precision: 12, scale: 2, mode: 'number' }),
    /** Pack sizes and prices as the source writes them ("Unit Price: ৳ 35.00 (12s pack: ৳ 420.00)"). */
    packageInfo: text('package_info'),
    inProduction: boolean('in_production'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('drugs_brand_trgm').using('gin', sql`lower(${t.brandName}) gin_trgm_ops`),
    index('drugs_generic_trgm').using('gin', sql`lower(${t.genericName}) gin_trgm_ops`),
    index('drugs_aliases_gin').using('gin', t.aliases),
    uniqueIndex('drugs_registration_no').on(t.registrationNo),
    uniqueIndex('drugs_external_id').on(t.externalId),
    index('drugs_generic_ref').on(t.genericRef),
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
