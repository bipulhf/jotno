import type { ReminderSchedule } from '@jotno/shared/reminders/schedule'
import {
  boolean,
  index,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { families, members, users } from './identity'
import { followUps, prescriptionItems, records } from './records'
import { vaccineScheduleItems } from './reference'

export const reminderKind = pgEnum('reminder_kind', ['medicine', 'follow_up', 'vaccine', 'custom'])
export const deliveryStatus = pgEnum('delivery_status', ['pending', 'sent', 'failed', 'skipped'])

export type { ReminderSchedule }

export const reminders = pgTable(
  'reminders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    kind: reminderKind('kind').notNull(),
    /** Source record: deleting it removes the reminder; its visibility decides who sees the reminder. */
    recordId: uuid('record_id').references(() => records.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    body: text('body'),
    // set null: editing a record rewrites its items; the reminder keeps working from its title
    prescriptionItemId: uuid('prescription_item_id').references(() => prescriptionItems.id, { onDelete: 'set null' }),
    followUpId: uuid('follow_up_id').references(() => followUps.id, { onDelete: 'set null' }),
    vaccinationScheduleItemId: uuid('vaccination_schedule_item_id').references(() => vaccineScheduleItems.id, {
      onDelete: 'set null',
    }),
    schedule: jsonb('schedule').$type<ReminderSchedule>().notNull(),
    active: boolean('active').notNull().default(true),
    pausedUntil: timestamp('paused_until', { withTimezone: true }),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('reminders_family_idx').on(t.familyId), index('reminders_member_idx').on(t.memberId)],
)

export const reminderRecipients = pgTable(
  'reminder_recipients',
  {
    reminderId: uuid('reminder_id')
      .notNull()
      .references(() => reminders.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.reminderId, t.userId] }), index('reminder_recipients_user_idx').on(t.userId)],
)

/** One row per occurrence: the unique key makes the minute tick idempotent (04). */
export const reminderDeliveries = pgTable(
  'reminder_deliveries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reminderId: uuid('reminder_id')
      .notNull()
      .references(() => reminders.id, { onDelete: 'cascade' }),
    scheduledFor: timestamp('scheduled_for', { withTimezone: true }).notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    status: deliveryStatus('status').notNull().default('pending'),
    /** Snoozed occurrences are inserted as pending rows. */
    snooze: boolean('snooze').notNull().default(false),
  },
  (t) => [
    uniqueIndex('reminder_deliveries_uq').on(t.reminderId, t.scheduledFor),
    index('reminder_deliveries_pending_idx').on(t.status, t.scheduledFor),
  ],
)
