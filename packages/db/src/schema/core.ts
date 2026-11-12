import { sql } from 'drizzle-orm'
import {
  bigserial,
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

export const jobStatus = pgEnum('job_status', ['queued', 'running', 'done', 'failed'])

export const jobs = pgTable(
  'jobs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    type: text('type').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    priority: smallint('priority').notNull().default(5),
    status: jobStatus('status').notNull().default('queued'),
    runAt: timestamp('run_at', { withTimezone: true }).notNull().defaultNow(),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(3),
    lockedAt: timestamp('locked_at', { withTimezone: true }),
    lockedBy: text('locked_by'),
    lastError: text('last_error'),
    dedupeKey: text('dedupe_key'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => [
    index('jobs_status_run_at_priority_idx').on(t.status, t.runAt, t.priority),
    uniqueIndex('jobs_dedupe_key_uq').on(t.dedupeKey),
  ],
)

export const appSettings = pgTable('app_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<unknown>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export type PlanLimits = { members: number; ai_uploads_month: number; ai_questions_month: number; storage_mb: number }

export const plans = pgTable('plans', {
  code: text('code').primaryKey(),
  nameEn: text('name_en').notNull(),
  nameBn: text('name_bn').notNull(),
  limits: jsonb('limits').$type<PlanLimits>().notNull(),
  priceMonthBdt: numeric('price_month_bdt', { precision: 12, scale: 2 }).notNull().default('0'),
  priceYearBdt: numeric('price_year_bdt', { precision: 12, scale: 2 }).notNull().default('0'),
  active: boolean('active').notNull().default(true),
})

/** Rate-limit hits (sliding window); shared by every API process and kept across restarts. */
export const rateHits = pgTable(
  'rate_hits',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    key: text('key').notNull(),
    at: timestamp('at', { withTimezone: true }).notNull(),
  },
  (t) => [index('rate_hits_key_at_idx').on(t.key, t.at)],
)

export const rateLocks = pgTable('rate_locks', {
  key: text('key').primaryKey(),
  until: timestamp('until', { withTimezone: true }).notNull(),
})
