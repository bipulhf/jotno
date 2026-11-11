import { index, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { families, users } from './identity'

const ts = (name: string) => timestamp(name, { withTimezone: true })

export const bugStatus = pgEnum('bug_status', ['open', 'fixed'])

/** What the app knew when the report was sent. Never record content: only where and on what device. */
export type BugContext = {
  path: string
  viewport: string
  locale: string
  theme: string
  online: boolean
  standalone: boolean
  error: string | null
  userAgent: string
}

/** A problem a signed-in person reported from the app; the platform admin reads and closes them. */
export const bugReports = pgTable(
  'bug_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    familyId: uuid('family_id').references(() => families.id, { onDelete: 'set null' }),
    message: text('message').notNull(),
    context: jsonb('context').$type<BugContext>().notNull(),
    status: bugStatus('status').notNull().default('open'),
    createdAt: ts('created_at').notNull().defaultNow(),
    fixedAt: ts('fixed_at'),
  },
  (t) => [index('bug_reports_status_created_idx').on(t.status, t.createdAt)],
)
