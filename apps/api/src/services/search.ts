import { records } from '@jotno/db/schema/records'
import { searchChunks } from '@jotno/db/schema/search'
import { clock } from '@jotno/shared/clock'
import type { SearchQuery } from '@jotno/shared/schemas/records'
import { expandQuery } from '@jotno/shared/search/expand'
import { highlightTerms, normalizeQuery, reciprocalRankFusion } from '@jotno/shared/search/fusion'
import type { SearchHitDto, SearchResultDto } from '@jotno/shared/types/records'
import { and, desc, eq, gte, inArray, lte, or, type SQL, sql } from 'drizzle-orm'
import type { Actor } from '../authz/actor'
import { VISIBLE_STATUSES, visibleRecordsWhere } from '../authz/records'
import { db } from '../db'
import { logger } from '../logger'
import { getEmbedder, getReranker, logAiUsage } from './ai'
import { summaryQuery, toSummary } from './record-queries'

const CANDIDATES = 50
/** Cosine similarity below this is noise (hashed fake vectors and real embeddings alike). */
const MIN_VECTOR_SIMILARITY = 0.3

/** 10-minute LRU of query embeddings (05 §4.3). A query embedded anew is logged as usage of the person searching. */
const embedCache = new Map<string, { at: number; v: number[] }>()
async function embedQuery(q: string, actor: Actor): Promise<number[] | null> {
  const now = clock.nowMs()
  const hit = embedCache.get(q)
  if (hit && now - hit.at < 600_000) {
    embedCache.delete(q)
    embedCache.set(q, hit)
    return hit.v
  }
  try {
    const { vectors, usage } = await getEmbedder().embed([q])
    await logAiUsage(usage, 'embedding', { familyId: actor.familyId, userId: actor.userId })
    const v = vectors[0]
    if (!v) return null
    embedCache.set(q, { at: now, v })
    if (embedCache.size > 500) embedCache.delete(embedCache.keys().next().value as string)
    return v
  } catch {
    return null // search still works on keywords when embeddings are down
  }
}

/** Chunk rows the actor may see (same rule as visibleRecordsWhere, on the denormalised columns). */
function chunkScope(actor: Actor, f: SearchQuery): SQL {
  const conds: SQL[] = [
    eq(searchChunks.familyId, actor.familyId),
    or(eq(searchChunks.visibility, 'family'), eq(searchChunks.memberId, actor.memberId)) as SQL,
    inArray(searchChunks.status, [...VISIBLE_STATUSES]),
  ]
  if (f.members.length) conds.push(inArray(searchChunks.memberId, f.members))
  if (f.types.length) conds.push(inArray(searchChunks.recordType, f.types))
  if (f.from) conds.push(gte(searchChunks.recordDate, f.from))
  if (f.to) conds.push(lte(searchChunks.recordDate, f.to))
  return and(...conds) as SQL
}

function bestLine(content: string, terms: string[]): string | null {
  const lines = content.split('\n').slice(1)
  let best: string | null = null
  let score = 0
  for (const l of lines) {
    const low = l.toLowerCase()
    const s = terms.filter((t) => low.includes(t)).length
    if (s > score) {
      score = s
      best = l
    }
  }
  const line = best ?? lines[0] ?? null
  return line && line.length > 220 ? `${line.slice(0, 217)}…` : line
}

/** Candidate record ids from one ranked chunk query (best chunk per record). */
async function ranked(where: SQL, scoreExpr: SQL, limit = CANDIDATES): Promise<{ id: string; content: string }[]> {
  const rows = (await db().execute(sql`
    select record_id as id, content from (
      select record_id, content, ${scoreExpr} as score,
             row_number() over (partition by record_id order by ${scoreExpr} desc) as rn
        from search_chunks where ${where}
    ) x where rn = 1 order by score desc limit ${limit}
  `)) as unknown as { id: string; content: string }[]
  return rows
}

type Hit = SearchHitDto & { content: string }

/** Hybrid search (05 §4): FTS (all words, then any expanded word) + trigram + vector, fused with RRF. */
export async function searchRecords(actor: Actor, f: SearchQuery): Promise<SearchResultDto> {
  const r = await hybridSearch(actor, f)
  return { ...r, items: r.items.map(({ content: _c, ...hit }) => hit) }
}

/** Hits looked at for a chat search before the best few are kept. */
const RERANK_POOL = 20

/**
 * Search for the chat's search_records tool: the hybrid search's top 20, reordered by the small model when there
 * are more hits than the tool returns (fused order kept when there is no reranker or it fails).
 */
export async function searchForChat(
  actor: Actor,
  f: Omit<SearchQuery, 'cursor' | 'limit'>,
  limit: number,
): Promise<SearchHitDto[]> {
  const { items } = await hybridSearch(actor, { ...f, cursor: 0, limit: RERANK_POOL })
  const hits = items.map(({ content: _c, ...hit }) => hit)
  const reranker = getReranker()
  if (!reranker || items.length <= limit) return hits.slice(0, limit)
  try {
    const { order, usage } = await reranker.rerank({ query: f.q, docs: items.map((i) => i.content), top: limit })
    await logAiUsage(usage, 'rerank', { familyId: actor.familyId, userId: actor.userId })
    // nothing judged relevant: keep the search's own best rather than answer from nothing
    return order.length ? order.flatMap((i) => (hits[i] ? [hits[i]] : [])) : hits.slice(0, limit)
  } catch (e) {
    logger().warn('rerank failed', { err: e instanceof Error ? e.message : 'error' })
    return hits.slice(0, limit)
  }
}

async function hybridSearch(
  actor: Actor,
  f: SearchQuery,
): Promise<{ items: Hit[]; terms: string[]; nextCursor: number | null }> {
  const q = normalizeQuery(f.q)
  if (!q) {
    const r = await chronological(actor, f)
    return { ...r, items: r.items.map((i) => ({ ...i, content: '' })) }
  }
  const words = expandQuery(q)
  const terms = [...new Set([...highlightTerms(q), ...words.filter((w) => w.length >= 3)])]
  const scope = chunkScope(actor, f)
  const fts = sql`websearch_to_tsquery('simple', jt_unaccent(${q}))`
  const lists: { id: string; content: string }[][] = []
  lists.push(await ranked(and(scope, sql`tsv @@ ${fts}`) as SQL, sql`ts_rank_cd(tsv, ${fts})`))
  // any of the search words: questions ("ammur sugar koto") and possessives miss the all-words match
  if (words.length > 1 || (words.length === 1 && words[0] !== q)) {
    const anyWord = sql`websearch_to_tsquery('simple', jt_unaccent(${words.join(' or ')}))`
    lists.push(await ranked(and(scope, sql`tsv @@ ${anyWord}`) as SQL, sql`ts_rank_cd(tsv, ${anyWord})`))
  }
  if (q.split(' ').length <= 3)
    lists.push(await ranked(and(scope, sql`${q} <% lower(content)`) as SQL, sql`word_similarity(${q}, lower(content))`))
  const v = await embedQuery(q, actor)
  if (v) {
    const vec = sql`${JSON.stringify(v)}::vector`
    lists.push(
      await ranked(
        and(scope, sql`embedding is not null`, sql`1 - (embedding <=> ${vec}) >= ${MIN_VECTOR_SIMILARITY}`) as SQL,
        sql`1 - (embedding <=> ${vec})`,
      ),
    )
  }
  const content = new Map<string, string>()
  for (const l of lists) for (const r of l) if (!content.has(r.id)) content.set(r.id, r.content)
  const fused = reciprocalRankFusion(lists.map((l) => l.map((r) => r.id)))
  const page = fused.slice(f.cursor, f.cursor + f.limit).map((x) => x.id)
  if (!page.length) return { items: [], terms, nextCursor: null }
  // records are re-checked with the main authz rule (defence in depth)
  const rows = await summaryQuery(and(visibleRecordsWhere(actor), inArray(records.id, page)) as SQL)
  const byId = new Map(rows.map((r) => [r.r.id, toSummary(r)]))
  const items: Hit[] = page.flatMap((id) => {
    const s = byId.get(id)
    const text = content.get(id) ?? ''
    return s ? [{ ...s, snippet: bestLine(text, terms), content: text }] : []
  })
  return { items, terms, nextCursor: f.cursor + f.limit < fused.length ? f.cursor + f.limit : null }
}

/** Empty query + filters → plain chronological list (05 §4.5). */
async function chronological(actor: Actor, f: SearchQuery): Promise<SearchResultDto> {
  const conds: SQL[] = [visibleRecordsWhere(actor)]
  if (f.members.length) conds.push(inArray(records.memberId, f.members))
  if (f.types.length) conds.push(inArray(records.type, f.types))
  if (f.from) conds.push(gte(records.recordDate, f.from))
  if (f.to) conds.push(lte(records.recordDate, f.to))
  const rows = await summaryQuery(and(...conds) as SQL)
    .orderBy(sql`${records.recordDate} desc nulls last`, desc(records.createdAt))
    .limit(f.limit + 1)
    .offset(f.cursor)
  const items = rows.slice(0, f.limit).map((r) => ({ ...toSummary(r), snippet: null }))
  return { items, terms: [], nextCursor: rows.length > f.limit ? f.cursor + f.limit : null }
}
