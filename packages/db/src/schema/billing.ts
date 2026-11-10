import { bigint, index, numeric, pgEnum, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { plans } from './core'
import { families, users } from './identity'

const ts = (name: string) => timestamp(name, { withTimezone: true })

export const paymentPeriod = pgEnum('payment_period', ['month', 'year'])
export const paymentStatus = pgEnum('payment_status', ['pending', 'approved', 'rejected'])

/** Manual bKash payment (01 §12.2). TrxIDs are stored upper-case and unique. */
export const paymentRequests = pgTable(
  'payment_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    submittedByUserId: uuid('submitted_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    planCode: text('plan_code')
      .notNull()
      .references(() => plans.code),
    period: paymentPeriod('period').notNull(),
    amountBdt: numeric('amount_bdt', { precision: 12, scale: 2 }).notNull(),
    trxId: text('trx_id').notNull().unique(),
    senderPhone: text('sender_phone').notNull(),
    status: paymentStatus('status').notNull().default('pending'),
    adminNote: text('admin_note'),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: ts('reviewed_at'),
    activeUntil: ts('active_until'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('payment_requests_status_idx').on(t.status, t.createdAt),
    index('payment_requests_family_idx').on(t.familyId),
  ],
)

/** Plan expiry notices already sent (7 days, 1 day, downgraded) — one per family per expiry date. */
export const planNotices = pgTable(
  'plan_notices',
  {
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    expiresAt: ts('expires_at').notNull(),
    kind: text('kind').notNull(),
    sentAt: ts('sent_at').notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.familyId, t.expiresAt, t.kind] })],
)

export const exportScope = pgEnum('export_scope', ['self', 'family'])
export const exportStatus = pgEnum('export_status', ['queued', 'building', 'ready', 'failed', 'expired'])

/** Data export (01 §13): a ZIP built by a job, downloadable for 24 hours. */
export const exportsTable = pgTable(
  'exports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    scope: exportScope('scope').notNull(),
    status: exportStatus('status').notNull().default('queued'),
    storageKey: text('storage_key'),
    bytes: bigint('bytes', { mode: 'number' }),
    expiresAt: ts('expires_at'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('exports_user_idx').on(t.userId)],
)
