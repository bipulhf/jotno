import { join } from 'node:path'
import { FakeExtractor } from '@jotno/ai/fake/extractor'
import { OpenAIExtractor } from '@jotno/ai/openai/extractor'
import type { DocumentExtractor, Usage } from '@jotno/ai/types'
import { aiModelPrices, aiUsageLog } from '@jotno/db/schema/ai'
import { aiConfigured } from '@jotno/shared/env'
import { eq } from 'drizzle-orm'
import { env } from '../config'
import { db } from '../db'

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
        ? new OpenAIExtractor(e.OPENAI_API_KEY, e.OPENAI_EXTRACTION_MODEL)
        : new FakeExtractor(fixturesDir())
  }
  return extractor
}

export function setExtractorForTests(x: DocumentExtractor | null): void {
  extractor = x
}

type Purpose = (typeof aiUsageLog.$inferInsert)['purpose']

/** One row per live call: tokens + estimated cost, never content. */
export async function logAiUsage(
  u: Usage,
  purpose: Purpose,
  who: { familyId?: string | null; userId?: string | null },
): Promise<void> {
  if (u.provider === 'fake') return
  const [price] = await db().select().from(aiModelPrices).where(eq(aiModelPrices.model, u.model))
  const cost = price
    ? (u.inputTokens * Number(price.inputPerMtokUsd) + u.outputTokens * Number(price.outputPerMtokUsd)) / 1_000_000
    : 0
  await db()
    .insert(aiUsageLog)
    .values({
      familyId: who.familyId ?? null,
      userId: who.userId ?? null,
      purpose,
      provider: u.provider,
      model: u.model,
      inputTokens: u.inputTokens,
      outputTokens: u.outputTokens,
      cachedTokens: u.cachedTokens ?? 0,
      estCostUsd: cost.toFixed(5),
    })
}
