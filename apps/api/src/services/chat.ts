import { CHAT_PROMPT as PROMPT } from '@jotno/ai/prompts/chat'
import { chatMessages, chatThreads } from '@jotno/db/schema/chat'
import { members, users } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { toLocalDate } from '@jotno/shared/dates'
import { formatDate } from '@jotno/shared/format'
import { CitationStream } from '@jotno/shared/search/citations'
import type { ChatMessageDto, ChatStreamEvent, ChatThreadDetailDto, ChatThreadDto } from '@jotno/shared/types/chat'
import { and, asc, desc, eq } from 'drizzle-orm'
import { takeToken } from '../auth/rate-limit'
import type { Actor } from '../authz/actor'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { logger } from '../logger'
import { getChatModel, getTitler, isAiReady, logAiUsage } from './ai'
import { runTool, type ToolContext, toolDefs } from './chat-tools'
import { refundQuota, takeQuota } from './quota'

const HISTORY_TURNS = 10

/** Message times strictly increase within a thread, so order is stable even when the clock stands still. */
function nextTime(after: Date | undefined): Date {
  const now = clock.nowMs()
  return new Date(after && after.getTime() >= now ? after.getTime() + 1 : now)
}

const toDto = (m: typeof chatMessages.$inferSelect): ChatMessageDto => ({
  id: m.id,
  role: m.role,
  content: m.content,
  citations: m.citations,
  charts: m.charts,
  createdAt: m.createdAt.toISOString(),
})

async function ownThread(actor: Actor, id: string) {
  const [t] = await db()
    .select()
    .from(chatThreads)
    .where(and(eq(chatThreads.id, id), eq(chatThreads.userId, actor.userId), eq(chatThreads.familyId, actor.familyId)))
  if (!t) throw notFound()
  return t
}

/** Threads are private to the user (01 §6.2). */
export async function listThreads(actor: Actor): Promise<ChatThreadDto[]> {
  const rows = await db()
    .select()
    .from(chatThreads)
    .where(and(eq(chatThreads.userId, actor.userId), eq(chatThreads.familyId, actor.familyId)))
    .orderBy(desc(chatThreads.updatedAt))
    .limit(100)
  return rows.map((t) => ({ id: t.id, title: t.title, updatedAt: t.updatedAt.toISOString() }))
}

export async function createThread(actor: Actor): Promise<ChatThreadDto> {
  const now = clock.now()
  const [t] = await db()
    .insert(chatThreads)
    .values({ userId: actor.userId, familyId: actor.familyId, createdAt: now, updatedAt: now })
    .returning()
  if (!t) throw new Error('thread insert failed')
  return { id: t.id, title: t.title, updatedAt: t.updatedAt.toISOString() }
}

export async function getThread(actor: Actor, id: string): Promise<ChatThreadDetailDto> {
  const t = await ownThread(actor, id)
  const msgs = await db()
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.threadId, id))
    .orderBy(asc(chatMessages.createdAt))
  return { id: t.id, title: t.title, updatedAt: t.updatedAt.toISOString(), messages: msgs.map(toDto) }
}

export async function deleteThread(actor: Actor, id: string): Promise<void> {
  await ownThread(actor, id)
  await db().delete(chatThreads).where(eq(chatThreads.id, id))
}

async function systemPrompt(actor: Actor): Promise<string> {
  const [me] = await db().select({ name: users.name }).from(users).where(eq(users.id, actor.userId))
  const fam = await db()
    .select({ id: members.id, name: members.displayName, relation: members.relation })
    .from(members)
    .where(eq(members.familyId, actor.familyId))
  return PROMPT.replace('{today}', `${toLocalDate(clock.now())} (${formatDate(clock.now(), 'en')})`)
    .replace('{userName}', me?.name ?? 'a family member')
    .replace('{membersList}', fam.map((m) => `${m.name} (${m.relation}, id ${m.id})`).join('; '))
}

/** Checks done before the stream opens, so the client gets a normal JSON error (limit sheet). */
export async function prepareQuestion(actor: Actor, threadId: string): Promise<void> {
  await ownThread(actor, threadId)
  const wait = takeToken(`chat:${actor.userId}`, 30, 60_000)
  if (wait) throw new AppError(429, 'RATE_LIMITED', 'Too many questions', { retryAfterSec: wait })
  if (!isAiReady()) throw new AppError(503, 'AI_NOT_CONFIGURED')
  if (!(await takeQuota(actor.familyId, 'ai_questions'))) throw new AppError(429, 'AI_QUESTION_LIMIT')
}

/**
 * One question → streamed answer (05 §6). Quota was taken in `prepareQuestion`; it is refunded when
 * the model fails before producing any text. Tools see only what this user may see.
 */
export async function answerQuestion(
  actor: Actor,
  threadId: string,
  text: string,
  emit: (e: ChatStreamEvent) => Promise<void>,
  signal: AbortSignal,
): Promise<void> {
  const prior = (
    await db()
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.threadId, threadId))
      .orderBy(desc(chatMessages.createdAt))
      .limit(HISTORY_TURNS * 2)
  ).reverse()
  const [userMsg] = await db()
    .insert(chatMessages)
    .values({ threadId, role: 'user', content: text, createdAt: nextTime(prior.at(-1)?.createdAt) })
    .returning()
  if (!userMsg) throw new Error('message insert failed')
  await emit({ type: 'start', userMessageId: userMsg.id })
  const history = [
    ...prior.map((m) => ({ role: m.role, content: m.content.replace(/\{\{c:\d+\}\}/g, '') })),
    { role: 'user' as const, content: text },
  ]

  const ctx: ToolContext = { actor, returned: new Map(), charts: [] }
  const cs = new CitationStream((id) => ctx.returned.has(id))
  let out = ''
  let chartsSent = 0
  const citations: ChatMessageDto['citations'] = []
  const flush = async (r: { text: string; cited: { n: number; recordId: string }[] }) => {
    if (r.text) {
      out += r.text
      await emit({ type: 'delta', text: r.text })
    }
    for (const c of r.cited) {
      const info = ctx.returned.get(c.recordId)
      if (!info) continue
      const cite = { n: c.n, recordId: c.recordId, ...info }
      citations.push(cite)
      await emit({ type: 'citation', ...cite })
    }
  }
  let pending = Promise.resolve()
  let usage: Awaited<ReturnType<ReturnType<typeof getChatModel>['run']>>['usage'] | null = null
  let failed: string | null = null
  try {
    const res = await getChatModel().run({
      system: await systemPrompt(actor),
      history,
      tools: toolDefs(),
      locale: actor.locale,
      signal,
      maxRounds: 8,
      maxTokens: 1500,
      callTool: async (name, args) => {
        const r = await runTool(ctx, name, args)
        for (; chartsSent < ctx.charts.length; chartsSent++) {
          const ch = ctx.charts[chartsSent]
          if (ch) await emit({ type: 'chart', ...ch })
        }
        return r
      },
      onText: (delta) => {
        // keep emission ordered even though the model's callback is synchronous
        pending = pending.then(() => flush(cs.push(delta)))
      },
    })
    usage = res.usage
  } catch (e) {
    failed = signal.aborted ? 'ABORTED' : 'AI_ERROR'
    if (!signal.aborted) logger().warn('chat failed', { threadId, err: e instanceof Error ? e.name : 'error' })
  }
  await pending
  await flush(cs.finish())

  if (failed && !out.trim()) {
    await refundQuota(actor.familyId, 'ai_questions')
    if (failed !== 'ABORTED') await emit({ type: 'error', code: 'AI_ERROR' })
    return
  }
  const [msg] = await db()
    .insert(chatMessages)
    .values({
      threadId,
      role: 'assistant',
      content: out,
      citations,
      charts: ctx.charts,
      usage: usage
        ? {
            inputTokens: usage.inputTokens,
            outputTokens: usage.outputTokens,
            model: usage.model,
            provider: usage.provider,
          }
        : null,
      createdAt: nextTime(userMsg.createdAt),
    })
    .returning()
  if (usage) await logAiUsage(usage, 'chat', { familyId: actor.familyId, userId: actor.userId })

  const thread = await ownThread(actor, threadId)
  let title = thread.title
  if (!title) {
    try {
      title = (await getTitler().title({ question: text, answer: out, locale: actor.locale })) || null
    } catch {
      title = null
    }
  }
  await db().update(chatThreads).set({ title, updatedAt: clock.now() }).where(eq(chatThreads.id, threadId))
  await emit({ type: 'done', messageId: msg?.id ?? '', title })
}
