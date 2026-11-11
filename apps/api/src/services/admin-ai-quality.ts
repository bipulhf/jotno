import { chatAnswerRatings, extractionReviews } from '@jotno/db/schema/ai'
import type { AdminAiQualityDto, AdminAnswerQuality, AdminReadingQuality } from '@jotno/shared/types/admin'
import { desc, gte, sql } from 'drizzle-orm'
import { db } from '../db'

/** Window the quality stats cover. */
export const QUALITY_DAYS = 90
/** Model and prompt versions shown, newest first. */
const VERSIONS = 6

/**
 * Correction rates of the AI's reading and ratings of chat answers, per model and prompt version (01 §14: counts
 * only, no content).
 */
export async function aiQuality(now: Date): Promise<AdminAiQualityDto> {
  const since = new Date(now.getTime() - QUALITY_DAYS * 86_400_000)
  const versions = await db()
    .select({
      model: extractionReviews.model,
      promptVersion: extractionReviews.promptVersion,
      documents: sql<number>`count(*)::int`,
      lastAt: sql<Date>`max(${extractionReviews.createdAt})`,
    })
    .from(extractionReviews)
    .where(gte(extractionReviews.createdAt, since))
    .groupBy(extractionReviews.model, extractionReviews.promptVersion)
    .orderBy(desc(sql`max(${extractionReviews.createdAt})`))
    .limit(VERSIONS)
  const sums = (await db().execute(sql`
    select r.model, r.prompt_version, e.key,
           sum((e.value->>'total')::int)::int as total, sum((e.value->>'changed')::int)::int as changed
      from ${extractionReviews} r cross join lateral jsonb_each(r.fields) e
     where r.created_at >= ${since.toISOString()}::timestamptz
     group by r.model, r.prompt_version, e.key
  `)) as unknown as { model: string; prompt_version: string | null; key: string; total: number; changed: number }[]
  const reading: AdminReadingQuality[] = versions.map((v) => ({
    model: v.model,
    promptVersion: v.promptVersion,
    documents: v.documents,
    lastAt: new Date(v.lastAt).toISOString(),
    fields: Object.fromEntries(
      sums
        .filter((s) => s.model === v.model && s.prompt_version === v.promptVersion)
        .map((s) => [s.key, { total: s.total, changed: s.changed }]),
    ),
  }))
  const answers: AdminAnswerQuality[] = (
    await db()
      .select({
        model: chatAnswerRatings.model,
        promptVersion: chatAnswerRatings.promptVersion,
        up: sql<number>`(count(*) filter (where ${chatAnswerRatings.rating} = 'up'))::int`,
        down: sql<number>`(count(*) filter (where ${chatAnswerRatings.rating} = 'down'))::int`,
        lastAt: sql<Date>`max(${chatAnswerRatings.createdAt})`,
      })
      .from(chatAnswerRatings)
      .where(gte(chatAnswerRatings.createdAt, since))
      .groupBy(chatAnswerRatings.model, chatAnswerRatings.promptVersion)
      .orderBy(desc(sql`max(${chatAnswerRatings.createdAt})`))
      .limit(VERSIONS)
  ).map((a) => ({ ...a, lastAt: new Date(a.lastAt).toISOString() }))
  const downTools = (await db().execute(sql`
    select tool, count(*)::int as count
      from ${chatAnswerRatings}, unnest(tools) as tool
     where rating = 'down' and created_at >= ${since.toISOString()}::timestamptz
     group by tool order by count desc, tool limit 8
  `)) as unknown as { tool: string; count: number }[]
  return { days: QUALITY_DAYS, reading, answers, downTools: downTools.map((d) => ({ tool: d.tool, count: d.count })) }
}
