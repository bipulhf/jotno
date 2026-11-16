import { createHash } from 'node:crypto'
import { CHAT_PROMPT_VERSION, CHAT_PROMPT as PROMPT } from '@jotno/ai/prompts/chat'
import { ChatRunFailed } from '@jotno/ai/types'
import { chatAnswerRatings } from '@jotno/db/schema/ai'
import { type ChatRef, chatMessages, chatThreads } from '@jotno/db/schema/chat'
import { members, users } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { toLocalDate } from '@jotno/shared/dates'
import { formatDate } from '@jotno/shared/format'
import type { Relation } from '@jotno/shared/schemas/family'
import { CitationStream } from '@jotno/shared/search/citations'
import { DashFilter } from '@jotno/shared/text/no-dash'
import type {
  ChatActionDto,
  ChatMessageDto,
  ChatStepDto,
  ChatStreamEvent,
  ChatThreadDetailDto,
  ChatThreadDto,
} from '@jotno/shared/types/chat'
import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, or } from 'drizzle-orm'
import { takeToken } from '../auth/rate-limit'
import type { Actor } from '../authz/actor'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { logger } from '../logger'
import { getChatModel, getTitler, isAiReady, logAiUsage } from './ai'
import { actionsByMessage, attachActions } from './chat-actions'
import { needsMoreReasoning } from './chat-effort'
import { recordForModel, runTool, stepDetail, type ToolContext, toolDefs } from './chat-tools'
import { refundQuota, takeQuota } from './quota'

const HISTORY_TURNS = 10
/**
 * Longest one answer may take, tool rounds included. An answer no longer ends with the connection that asked for
 * it, so it has its own limit.
 */
export const ANSWER_BUDGET_MS = 240_000
/** An "answering" mark older than this was left by a process that died while answering. */
const ANSWER_STALE_MS = ANSWER_BUDGET_MS + 60_000
/** How often an answer in progress looks for the person's Stop. */
const STOP_CHECK_MS = 1000
let stopCheckMs = STOP_CHECK_MS
export function setStopCheckForTests(ms: number | null): void {
  stopCheckMs = ms ?? STOP_CHECK_MS
}

const isAnswering = (t: { answeringSince: Date | null }) =>
  t.answeringSince !== null && clock.nowMs() - t.answeringSince.getTime() < ANSWER_STALE_MS

/** Mark the thread as being answered; false when an answer is already under way there. */
async function beginAnswer(threadId: string): Promise<boolean> {
  const now = clock.now()
  const rows = await db()
    .update(chatThreads)
    .set({ answeringSince: now, stopRequestedAt: null })
    .where(
      and(
        eq(chatThreads.id, threadId),
        or(
          isNull(chatThreads.answeringSince),
          lt(chatThreads.answeringSince, new Date(now.getTime() - ANSWER_STALE_MS)),
        ),
      ),
    )
    .returning({ id: chatThreads.id })
  return rows.length > 0
}

const endAnswer = (threadId: string) =>
  db().update(chatThreads).set({ answeringSince: null, stopRequestedAt: null }).where(eq(chatThreads.id, threadId))
/** At most this many records attached to one question. */
export const MAX_REFS = 5

/** Message times strictly increase within a thread, so order is stable even when the clock stands still. */
function nextTime(after: Date | undefined): Date {
  const now = clock.nowMs()
  return new Date(after && after.getTime() >= now ? after.getTime() + 1 : now)
}

const toDto = (
  m: typeof chatMessages.$inferSelect,
  actions: ChatActionDto[] = [],
  rating: 'up' | 'down' | null = null,
): ChatMessageDto => ({
  id: m.id,
  role: m.role,
  content: m.content,
  citations: m.citations,
  charts: m.charts,
  steps: m.steps,
  actions,
  refs: m.refs,
  rating,
  createdAt: m.createdAt.toISOString(),
})

/** Every answer ends by pointing to a doctor (owner's rule); added when the model left it out. */
const DOCTOR_LINES = {
  bn: 'এ বিষয়ে সবসময় আপনার ডাক্তারের পরামর্শ নিন।',
  en: 'Always consult your doctor about this.',
}
const HAS_DOCTOR_LINE = /ডাক্তার(?:ের)?(?: বা ফার্মাসিস্টের)? পরামর্শ নিন|consult (?:your|a) doctor|confirm with your doctor/i

export function doctorLineFor(answer: string, locale: 'bn' | 'en'): string | null {
  if (HAS_DOCTOR_LINE.test(answer)) return null
  const lang = /[ঀ-৿]/.test(answer) ? 'bn' : /[a-z]/i.test(answer) ? 'en' : locale
  return DOCTOR_LINES[lang]
}

/** One prompt-cache group per family (its member list is part of the prompt); hashed, so no id leaves the server. */
export function chatCacheKey(familyId: string): string {
  return `chat-${CHAT_PROMPT_VERSION}-${createHash('sha256').update(familyId).digest('hex').slice(0, 16)}`
}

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
  const actions = await actionsByMessage(actor, id)
  const answers = msgs.filter((m) => m.role === 'assistant').map((m) => m.id)
  const ratings = new Map(
    answers.length
      ? (
          await db()
            .select({ id: chatAnswerRatings.messageId, rating: chatAnswerRatings.rating })
            .from(chatAnswerRatings)
            .where(inArray(chatAnswerRatings.messageId, answers))
        ).map((r) => [r.id, r.rating])
      : [],
  )
  return {
    id: t.id,
    title: t.title,
    updatedAt: t.updatedAt.toISOString(),
    answering: isAnswering(t),
    messages: msgs.map((m) => toDto(m, actions.get(m.id), ratings.get(m.id) ?? null)),
  }
}

/**
 * Thumbs up or down on one of the user's own answers (null takes it back). Kept for the admin's quality stats with
 * the tools the answer used and its model and prompt version; never the question or the answer.
 */
export async function rateAnswer(
  actor: Actor,
  threadId: string,
  messageId: string,
  rating: 'up' | 'down' | null,
): Promise<void> {
  await ownThread(actor, threadId)
  const [m] = await db()
    .select()
    .from(chatMessages)
    .where(and(eq(chatMessages.id, messageId), eq(chatMessages.threadId, threadId), eq(chatMessages.role, 'assistant')))
  if (!m) throw notFound()
  if (!rating) {
    await db().delete(chatAnswerRatings).where(eq(chatAnswerRatings.messageId, messageId))
    return
  }
  const row = {
    rating,
    tools: [...new Set(m.steps.map((s) => s.tool))].sort(),
    model: m.usage?.model ?? null,
    promptVersion: m.usage?.promptVersion ?? null,
    createdAt: clock.now(),
  }
  await db()
    .insert(chatAnswerRatings)
    .values({ messageId, userId: actor.userId, familyId: actor.familyId, ...row })
    .onConflictDoUpdate({ target: chatAnswerRatings.messageId, set: row })
}

export async function deleteThread(actor: Actor, id: string): Promise<void> {
  await ownThread(actor, id)
  await db().delete(chatThreads).where(eq(chatThreads.id, id))
}

async function systemPrompt(actor: Actor): Promise<{
  prompt: string
  memberNames: Map<string, string>
  family: { id: string; name: string; relation: Relation }[]
}> {
  const [me] = await db().select({ name: users.name }).from(users).where(eq(users.id, actor.userId))
  const fam = await db()
    .select({ id: members.id, name: members.displayName, relation: members.relation })
    .from(members)
    .where(eq(members.familyId, actor.familyId))
  const prompt = PROMPT.replace('{today}', `${toLocalDate(clock.now())} (${formatDate(clock.now(), 'en')})`)
    .replace('{userName}', me?.name ?? 'a family member')
    .replace('{membersList}', fam.map((m) => `${m.name} (${m.relation}, id ${m.id})`).join('; '))
  return { prompt, memberNames: new Map(fam.map((m) => [m.id, m.name])), family: fam }
}

/**
 * Checks done before the stream opens, so the client gets a normal JSON error (limit sheet). On success the
 * thread is marked as being answered and one AI question is taken; `answerQuestion` must follow.
 */
export async function prepareQuestion(actor: Actor, threadId: string): Promise<void> {
  await ownThread(actor, threadId)
  const wait = await takeToken(`chat:${actor.userId}`, 30, 60_000)
  if (wait) throw new AppError(429, 'RATE_LIMITED', 'Too many questions', { retryAfterSec: wait })
  if (!isAiReady()) throw new AppError(503, 'AI_NOT_CONFIGURED')
  if (!(await beginAnswer(threadId))) throw new AppError(409, 'ANSWER_IN_PROGRESS', 'An answer is being written')
  if (!(await takeQuota(actor.familyId, 'ai_questions'))) {
    await endAnswer(threadId)
    throw new AppError(429, 'AI_QUESTION_LIMIT')
  }
}

/** The person tapped Stop: the answer in progress ends at its next check and what it has written is kept. */
export async function stopAnswer(actor: Actor, threadId: string): Promise<{ stopping: boolean }> {
  await ownThread(actor, threadId)
  const rows = await db()
    .update(chatThreads)
    .set({ stopRequestedAt: clock.now() })
    .where(and(eq(chatThreads.id, threadId), isNotNull(chatThreads.answeringSince)))
    .returning({ id: chatThreads.id })
  return { stopping: rows.length > 0 }
}

/**
 * One question → streamed answer (05 §6). The answer is written to the end whether or not anyone is still
 * listening (`emit` may go nowhere once a phone has lost its connection) and is saved in the thread; only the
 * person's Stop or the time limit ends it early. Quota was taken in `prepareQuestion`.
 */
export async function answerQuestion(
  actor: Actor,
  threadId: string,
  text: string,
  emit: (e: ChatStreamEvent) => Promise<void>,
  recordIds: string[] = [],
): Promise<void> {
  const ctrl = new AbortController()
  let stopped = false
  const budget = setTimeout(() => ctrl.abort(new Error('answer time limit')), ANSWER_BUDGET_MS)
  const watch = setInterval(() => {
    void db()
      .select({ at: chatThreads.stopRequestedAt })
      .from(chatThreads)
      .where(eq(chatThreads.id, threadId))
      .then(([t]) => {
        if (!t?.at) return
        stopped = true
        ctrl.abort(new Error('stopped'))
      })
      .catch(() => {})
  }, stopCheckMs)
  try {
    await writeAnswer(actor, threadId, text, emit, recordIds, ctrl.signal, () => stopped)
  } finally {
    clearTimeout(budget)
    clearInterval(watch)
    await endAnswer(threadId)
  }
}

/** The answer itself. Tools see only what this user may see. */
async function writeAnswer(
  actor: Actor,
  threadId: string,
  text: string,
  emit: (e: ChatStreamEvent) => Promise<void>,
  recordIds: string[],
  signal: AbortSignal,
  wasStopped: () => boolean,
): Promise<void> {
  const prior = (
    await db()
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.threadId, threadId))
      .orderBy(desc(chatMessages.createdAt))
      .limit(HISTORY_TURNS * 2)
  ).reverse()
  const ctx: ToolContext = { actor, returned: new Map(), charts: [], threadId, actions: [] }
  // records the user attached: only ones this user may see; the rest are left out quietly
  const attached: unknown[] = []
  for (const id of [...new Set(recordIds)].slice(0, MAX_REFS)) {
    try {
      const rec = await recordForModel(ctx, id)
      // the details name the member only by id; the model needs the name
      attached.push({ ...rec, memberName: ctx.returned.get(rec.id)?.memberName ?? null })
    } catch {
      /* not found or not visible to this user */
    }
  }
  const refs: ChatRef[] = [...ctx.returned].map(([recordId, info]) => ({ recordId, ...info }))
  const [userMsg] = await db()
    .insert(chatMessages)
    .values({ threadId, role: 'user', content: text, refs, createdAt: nextTime(prior.at(-1)?.createdAt) })
    .returning()
  if (!userMsg) throw new Error('message insert failed')
  await emit({ type: 'start', userMessageId: userMsg.id })
  const history = [
    ...prior.map((m) => ({
      role: m.role,
      // earlier attachments stay findable: the model can fetch them again by id
      content:
        m.content.replace(/\{\{c:\d+\}\}/g, '') +
        (m.refs.length
          ? `\n(attached records: ${m.refs.map((r) => `${r.title || r.recordType}, id ${r.recordId}`).join('; ')})`
          : ''),
    })),
    { role: 'user' as const, content: text },
  ]

  const steps: ChatStepDto[] = []
  const cs = new CitationStream((id) => ctx.returned.has(id))
  const dash = new DashFilter()
  let out = ''
  let chartsSent = 0
  const citations: ChatMessageDto['citations'] = []
  const flush = async (r: { text: string; cited: { n: number; recordId: string }[] }, last = false) => {
    const text = dash.push(r.text) + (last ? dash.end() : '')
    if (text) {
      out += text
      await emit({ type: 'delta', text })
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
  let usage: Awaited<ReturnType<Awaited<ReturnType<typeof getChatModel>>['run']>>['usage'] | null = null
  let failed: string | null = null
  const { prompt, memberNames, family } = await systemPrompt(actor)
  try {
    const model = await getChatModel()
    const res = await model.run({
      system: prompt,
      history,
      tools: toolDefs(),
      locale: actor.locale,
      signal,
      ...(attached.length ? { attachments: JSON.stringify(attached) } : {}),
      maxRounds: 8,
      maxTokens: 1500,
      cacheKey: chatCacheKey(actor.familyId),
      ...(needsMoreReasoning(text, family, attached.length) ? { minEffort: 'medium' as const } : {}),
      callTool: async (name, args) => {
        // each tool call is a visible step: running now, then done or failed
        const step: ChatStepDto = {
          id: crypto.randomUUID(),
          tool: name,
          status: 'running',
          detail: stepDetail(args, memberNames),
        }
        await pending
        await emit({ type: 'step', ...step })
        const before = ctx.actions?.length ?? 0
        try {
          const r = await runTool(ctx, name, args)
          steps.push({ ...step, status: 'done' })
          await emit({ type: 'step', ...step, status: 'done' })
          for (const action of ctx.actions?.slice(before) ?? []) await emit({ type: 'action', action })
          for (; chartsSent < ctx.charts.length; chartsSent++) {
            const ch = ctx.charts[chartsSent]
            if (ch) await emit({ type: 'chart', ...ch })
          }
          return r
        } catch (e) {
          steps.push({ ...step, status: 'error' })
          await emit({ type: 'step', ...step, status: 'error' })
          throw e
        }
      },
      onText: (delta) => {
        // keep emission ordered even though the model's callback is synchronous
        pending = pending.then(() => flush(cs.push(delta)))
      },
    })
    usage = { ...res.usage, promptVersion: CHAT_PROMPT_VERSION }
  } catch (e) {
    // rounds that finished before the failure (or the Stop) were paid for
    if (e instanceof ChatRunFailed) usage = { ...e.usage, promptVersion: CHAT_PROMPT_VERSION }
    failed = wasStopped() ? 'ABORTED' : 'AI_ERROR'
    if (failed === 'AI_ERROR')
      logger().warn('chat failed', {
        threadId,
        err: signal.aborted ? 'time limit' : e instanceof Error ? e.name : 'error',
      })
  }
  await pending
  await flush(cs.finish(), true)
  if (out.trim()) {
    const line = doctorLineFor(out, actor.locale)
    if (line) await flush({ text: `\n\n${line}`, cited: [] })
  }

  // what the model used is recorded whether or not an answer came of it
  if (usage && usage.inputTokens + usage.outputTokens > 0)
    await logAiUsage(usage, 'chat', { familyId: actor.familyId, userId: actor.userId })

  if (!out.trim()) {
    // nothing to show. A question the person stopped is not given back (the model has already been working on
    // it); any other answer that came out empty is, whether the model failed or only wrote nothing.
    if (failed !== 'ABORTED') {
      if (!failed) logger().warn('chat answer was empty', { threadId })
      await refundQuota(actor.familyId, 'ai_questions')
      await emit({ type: 'error', code: 'AI_ERROR' })
    }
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
      steps: steps.map((st) => ({
        id: st.id,
        tool: st.tool,
        status: st.status === 'error' ? 'error' : 'done',
        detail: st.detail,
      })),
      usage: usage
        ? {
            inputTokens: usage.inputTokens,
            outputTokens: usage.outputTokens,
            model: usage.model,
            provider: usage.provider,
            promptVersion: CHAT_PROMPT_VERSION,
          }
        : null,
      createdAt: nextTime(userMsg.createdAt),
    })
    .returning()
  if (msg)
    await attachActions(
      threadId,
      msg.id,
      (ctx.actions ?? []).map((a) => a.id),
    )
  const thread = await ownThread(actor, threadId)
  let title = thread.title
  if (!title) {
    try {
      const named = await getTitler().title({ question: text, answer: out, locale: actor.locale })
      await logAiUsage(named.usage, 'title', { familyId: actor.familyId, userId: actor.userId })
      title = named.title || null
    } catch {
      title = null
    }
  }
  await db().update(chatThreads).set({ title, updatedAt: clock.now() }).where(eq(chatThreads.id, threadId))
  await emit({ type: 'done', messageId: msg?.id ?? '', title })
}
