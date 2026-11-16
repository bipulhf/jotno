import {
  char,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'
import { families, users } from './identity'

export const usageCounters = pgTable(
  'usage_counters',
  {
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    period: char('period', { length: 7 }).notNull(),
    aiUploads: integer('ai_uploads').notNull().default(0),
    aiQuestions: integer('ai_questions').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.familyId, t.period] })],
)

export const aiPurpose = pgEnum('ai_purpose', [
  'extraction',
  'embedding',
  'query_parse',
  'chat',
  'share_summary',
  'eval',
  'title',
  'rerank',
])

/** Token & cost accounting only — never content (05 intro, 03 §11). */
export const aiUsageLog = pgTable(
  'ai_usage_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id').references(() => families.id, { onDelete: 'set null' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    purpose: aiPurpose('purpose').notNull(),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    /** Prompt hash (packages/ai prompts/version.ts); null for calls without a versioned prompt. */
    promptVersion: text('prompt_version'),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    cachedTokens: integer('cached_tokens').notNull().default(0),
    estCostUsd: numeric('est_cost_usd', { precision: 10, scale: 5 }).notNull().default('0'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('ai_usage_log_family_created_idx').on(t.familyId, t.createdAt)],
)

export const aiModelPrices = pgTable('ai_model_prices', {
  model: text('model').primaryKey(),
  inputPerMtokUsd: numeric('input_per_mtok_usd', { precision: 10, scale: 4 }).notNull().default('0'),
  outputPerMtokUsd: numeric('output_per_mtok_usd', { precision: 10, scale: 4 }).notNull().default('0'),
  /** Price of input tokens read from the provider's prompt cache; null = charged like any input. */
  cachedInputPerMtokUsd: numeric('cached_input_per_mtok_usd', { precision: 10, scale: 4 }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

/**
 * One row per AI draft a person confirmed: for each part of the reading (medicine names, doses, test values…),
 * how many the AI gave and how many the person changed. Counts only, never content or a record id (01 §14).
 */
export const extractionReviews = pgTable(
  'extraction_reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id').references(() => families.id, { onDelete: 'set null' }),
    model: text('model').notNull(),
    promptVersion: text('prompt_version'),
    recordType: text('record_type').notNull(),
    fields: jsonb('fields').$type<Record<string, { total: number; changed: number }>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('extraction_reviews_created_idx').on(t.createdAt)],
)

export const answerRating = pgEnum('answer_rating', ['up', 'down'])

/**
 * A person's thumbs up or down on a chat answer, with the tools the answer used and the model and prompt version.
 * No text and no link to the thread is needed to read the stats, so the rating stays when the thread is deleted;
 * `messageId` only lets the person change their rating.
 */
export const chatAnswerRatings = pgTable(
  'chat_answer_ratings',
  {
    messageId: uuid('message_id').primaryKey(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    familyId: uuid('family_id').references(() => families.id, { onDelete: 'set null' }),
    rating: answerRating('rating').notNull(),
    tools: text('tools').array().notNull().default([]),
    model: text('model'),
    promptVersion: text('prompt_version'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('chat_answer_ratings_created_idx').on(t.createdAt)],
)
