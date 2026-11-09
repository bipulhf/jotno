import type { EmergencyContact } from '@jotno/shared/types/sharing'
import { sql } from 'drizzle-orm'
import { boolean, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { families, members, users } from './identity'

const ts = (name: string) => timestamp(name, { withTimezone: true })

export const summaryStatus = pgEnum('summary_status', ['pending', 'ready', 'failed', 'none'])

/** Share with a doctor (01 §9). Only the sha256 of the token is stored. */
export const shares = pgTable(
  'shares',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    tokenHash: text('token_hash').notNull().unique(),
    recordIds: uuid('record_ids').array().notNull().default(sql`'{}'::uuid[]`),
    includeSummary: boolean('include_summary').notNull().default(false),
    summaryMd: text('summary_md'),
    summaryStatus: summaryStatus('summary_status').notNull().default('none'),
    expiresAt: ts('expires_at').notNull(),
    revokedAt: ts('revoked_at'),
    viewCount: integer('view_count').notNull().default(0),
    lastViewedAt: ts('last_viewed_at'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('shares_member_idx').on(t.memberId)],
)

/** Emergency card (01 §10), one per member. The public token is kept as-is to render the QR; rotating replaces it. */
export const emergencyCards = pgTable('emergency_cards', {
  memberId: uuid('member_id')
    .primaryKey()
    .references(() => members.id, { onDelete: 'cascade' }),
  publicEnabled: boolean('public_enabled').notNull().default(false),
  publicToken: text('public_token').unique(),
  contacts: jsonb('contacts').$type<EmergencyContact[]>().notNull().default(sql`'[]'::jsonb`),
  note: text('note'),
  showPhoto: boolean('show_photo').notNull().default(false),
  medicinesOverride: jsonb('medicines_override').$type<string[] | null>(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
})
