import { char, index, integer, numeric, pgEnum, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core'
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
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})
