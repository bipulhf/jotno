import { join } from 'node:path'
import { FakeChatModel } from '@jotno/ai/fake/chat'
import { FakeEmbedder } from '@jotno/ai/fake/embedder'
import { FakeExtractor } from '@jotno/ai/fake/extractor'
import { FakeSummarizer } from '@jotno/ai/fake/summarizer'
import { FakeTitler } from '@jotno/ai/fake/titler'
import { OpenAIChatModel } from '@jotno/ai/openai/chat'
import { OpenAIEmbedder } from '@jotno/ai/openai/embedder'
import { OpenAIExtractor } from '@jotno/ai/openai/extractor'
import { OpenAIReranker } from '@jotno/ai/openai/reranker'
import { OpenAISummarizer } from '@jotno/ai/openai/summarizer'
import { OpenAITitler } from '@jotno/ai/openai/titler'
import type { ChatModel, DocumentExtractor, Embedder, Reranker, Summarizer, Titler, Usage } from '@jotno/ai/types'
import { aiModelPrices, aiUsageLog } from '@jotno/db/schema/ai'
import { clock } from '@jotno/shared/clock'
import { aiConfigured } from '@jotno/shared/env'
import { eq } from 'drizzle-orm'
import { env } from '../config'
import { db } from '../db'
import { setting } from './billing'

let extractor: DocumentExtractor | null = null

export function isAiReady(): boolean {
  return aiConfigured(env())
}

export function fixturesDir(): string {
  return env().FIXTURES_DIR || join(import.meta.dir, '../../../../e2e/fixtures')
}

/** Provider chosen by AI_PROVIDER; tests always run the fake. */
export function getExtractor(): DocumentExtractor {
  if (!extractor) {
    const e = env()
    extractor =
      e.AI_PROVIDER === 'live'
        ? new OpenAIExtractor(e.OPENAI_API_KEY, e.OPENAI_EXTRACTION_MODEL, fetch, e.OPENAI_EXTRACTION_EFFORT)
        : new FakeExtractor(fixturesDir())
  }
  return extractor
}

export function setExtractorForTests(x: DocumentExtractor | null): void {
  extractor = x
}

let embedder: Embedder | null = null
let chatModel: ChatModel | null = null
let titler: Titler | null = null

export function getEmbedder(): Embedder {
  if (!embedder) {
    const e = env()
    embedder =
      e.AI_PROVIDER === 'live' && e.OPENAI_API_KEY
        ? new OpenAIEmbedder(e.OPENAI_API_KEY, e.OPENAI_EMBEDDING_MODEL, e.EMBEDDING_DIMENSIONS)
        : new FakeEmbedder(e.EMBEDDING_DIMENSIONS)
  }
  return embedder
}

export function setEmbedderForTests(x: Embedder | null): void {
  embedder = x
}

export type ChatEffort = 'low' | 'medium' | 'high'
export type AiSettings = { chatModel: string; chatEffort: ChatEffort }

/** Chat model and effort picked by the platform admin (app_settings), with env defaults. */
export async function aiSettings(): Promise<AiSettings> {
  const e = env()
  return {
    chatModel: await setting('chat_model', e.OPENAI_CHAT_MODEL || e.OPENAI_EXTRACTION_MODEL),
    chatEffort: await setting<ChatEffort>('chat_effort', 'low'),
  }
}

let chatCache: { key: string; model: ChatModel; at: number } | null = null

/**
 * The chat model, always OpenAI (users agree to OpenAI reading their documents and answering questions).
 * Re-read every 30 s so a change in the admin panel applies without a restart; tests use the fake.
 */
export async function getChatModel(): Promise<ChatModel> {
  if (chatModel) return chatModel
  const e = env()
  if (e.AI_PROVIDER !== 'live') {
    chatModel = new FakeChatModel()
    return chatModel
  }
  if (chatCache && clock.nowMs() - chatCache.at < 30_000) return chatCache.model
  const s = await aiSettings()
  const key = `${s.chatModel}|${s.chatEffort}`
  if (chatCache?.key !== key) {
    const model = new OpenAIChatModel(e.OPENAI_API_KEY, s.chatModel, s.chatEffort)
    chatCache = { key, model, at: clock.nowMs() }
  } else chatCache.at = clock.nowMs()
  return chatCache.model
}

export function getTitler(): Titler {
  if (!titler) {
    const e = env()
    titler =
      e.AI_PROVIDER === 'live' && e.OPENAI_API_KEY && e.OPENAI_SMALL_MODEL
        ? new OpenAITitler(e.OPENAI_API_KEY, e.OPENAI_SMALL_MODEL)
        : new FakeTitler()
  }
  return titler
}

let reranker: Reranker | null | undefined

/** Chat search reranking with the small model; null (fused order kept) when no small model is set or in tests. */
export function getReranker(): Reranker | null {
  if (reranker === undefined) {
    const e = env()
    reranker =
      e.AI_PROVIDER === 'live' && e.OPENAI_API_KEY && e.OPENAI_SMALL_MODEL
        ? new OpenAIReranker(e.OPENAI_API_KEY, e.OPENAI_SMALL_MODEL)
        : null
  }
  return reranker
}

export function setRerankerForTests(r: Reranker | null | undefined): void {
  reranker = r
}

let summarizer: Summarizer | null = null

/** Doctor share summaries: OpenAI, with the chat model the admin picked. */
export async function getSummarizer(): Promise<Summarizer> {
  if (summarizer) return summarizer
  const e = env()
  if (e.AI_PROVIDER !== 'live') {
    summarizer = new FakeSummarizer()
    return summarizer
  }
  const s = await aiSettings()
  return new OpenAISummarizer(e.OPENAI_API_KEY, s.chatModel)
}

export function setChatModelForTests(m: ChatModel | null): void {
  chatModel = m
}

type Purpose = (typeof aiUsageLog.$inferInsert)['purpose']

type Price = { inputPerMtokUsd: string; outputPerMtokUsd: string; cachedInputPerMtokUsd: string | null }

/**
 * Estimated cost of one call in USD. `inputTokens` counts every input token, the cached ones among them; those
 * are charged at the model's cached price when one is set.
 */
export function estimateCost(u: Pick<Usage, 'inputTokens' | 'outputTokens' | 'cachedTokens'>, price: Price): number {
  const cached = Math.min(u.cachedTokens ?? 0, u.inputTokens)
  const input = Number(price.inputPerMtokUsd)
  const cachedPrice = price.cachedInputPerMtokUsd === null ? input : Number(price.cachedInputPerMtokUsd)
  return (
    ((u.inputTokens - cached) * input + cached * cachedPrice + u.outputTokens * Number(price.outputPerMtokUsd)) /
    1_000_000
  )
}

/** One row per live call: tokens + estimated cost, never content. */
export async function logAiUsage(
  u: Usage,
  purpose: Purpose,
  who: { familyId?: string | null; userId?: string | null },
): Promise<void> {
  if (u.provider === 'fake') return
  const [price] = await db().select().from(aiModelPrices).where(eq(aiModelPrices.model, u.model))
  const cost = price ? estimateCost(u, price) : 0
  await db()
    .insert(aiUsageLog)
    .values({
      familyId: who.familyId ?? null,
      userId: who.userId ?? null,
      purpose,
      provider: u.provider,
      model: u.model,
      promptVersion: u.promptVersion ?? null,
      inputTokens: u.inputTokens,
      outputTokens: u.outputTokens,
      cachedTokens: u.cachedTokens ?? 0,
      estCostUsd: cost.toFixed(5),
    })
}
