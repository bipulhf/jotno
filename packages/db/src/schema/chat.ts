import { index, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { families, members, users } from './identity'

export const chatRole = pgEnum('chat_role', ['user', 'assistant'])

export type ChatCitation = {
  n: number
  recordId: string
  recordType: string
  recordDate: string | null
  title: string
  memberName: string
}
/** A record the user attached to a question. */
export type ChatRef = Omit<ChatCitation, 'n'>
export type ChatChart = { chartId: string; memberId: string; test: string }
export type ChatUsage = {
  inputTokens: number
  outputTokens: number
  model: string
  provider: string
  promptVersion?: string
}
/** One thing the assistant did while answering (a tool call), shown as a step in the answer. */
export type ChatStep = { id: string; tool: string; status: 'done' | 'error'; detail: string | null }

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
    /**
     * Set while an answer is being written, cleared when it is saved. The answer goes on when the phone loses its
     * connection, so this is how the app knows to wait for it; it also keeps a thread to one answer at a time.
     */
    answeringSince: timestamp('answering_since', { withTimezone: true }),
    /** The person tapped Stop: the answer in progress ends at the next check, in whichever process writes it. */
    stopRequestedAt: timestamp('stop_requested_at', { withTimezone: true }),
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
    steps: jsonb('steps').$type<ChatStep[]>().notNull().default([]),
    /** Records the user attached to this question. */
    refs: jsonb('refs').$type<ChatRef[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('chat_messages_thread').on(t.threadId, t.createdAt)],
)

export const chatActionKind = pgEnum('chat_action_kind', [
  'reminder',
  'share_link',
  'emergency_update',
  'pharmacy_entry',
])
export const chatActionStatus = pgEnum('chat_action_status', ['pending', 'confirmed', 'cancelled', 'failed'])

/**
 * Something the assistant prepared for the user (a reminder, a doctor link, an emergency-card change,
 * a pharmacy medicine). Nothing changes until the user who asked confirms it.
 */
export const chatActions = pgTable(
  'chat_actions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    threadId: uuid('thread_id')
      .notNull()
      .references(() => chatThreads.id, { onDelete: 'cascade' }),
    messageId: uuid('message_id').references(() => chatMessages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    kind: chatActionKind('kind').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    status: chatActionStatus('status').notNull().default('pending'),
    result: jsonb('result').$type<Record<string, unknown> | null>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => [index('chat_actions_thread').on(t.threadId, t.createdAt)],
)
