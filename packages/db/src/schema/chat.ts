import { index, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { families, users } from './identity'

export const chatRole = pgEnum('chat_role', ['user', 'assistant'])

export type ChatCitation = {
  n: number
  recordId: string
  recordType: string
  recordDate: string | null
  title: string
  memberName: string
}
export type ChatChart = { chartId: string; memberId: string; test: string }
export type ChatUsage = { inputTokens: number; outputTokens: number; model: string; provider: string }

/** Chat threads are private to the user who created them (01 §6.2). */
export const chatThreads = pgTable(
  'chat_threads',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    title: text('title'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('chat_threads_user').on(t.userId, t.updatedAt)],
)

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    threadId: uuid('thread_id')
      .notNull()
      .references(() => chatThreads.id, { onDelete: 'cascade' }),
    role: chatRole('role').notNull(),
    content: text('content').notNull(),
    citations: jsonb('citations').$type<ChatCitation[]>().notNull().default([]),
    charts: jsonb('charts').$type<ChatChart[]>().notNull().default([]),
    usage: jsonb('usage').$type<ChatUsage | null>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('chat_messages_thread').on(t.threadId, t.createdAt)],
)
