import { members } from '@jotno/db/schema/identity'
import { prescriptionItems, records } from '@jotno/db/schema/records'
import { drugs } from '@jotno/db/schema/reference'
import { searchChunks } from '@jotno/db/schema/search'
import { clock } from '@jotno/shared/clock'
import { buildChunkText, type ChunkRecord, splitChunks } from '@jotno/shared/search/chunk'
import { and, eq, inArray, or, sql } from 'drizzle-orm'
import type { Actor } from '../authz/actor'
import { VISIBLE_STATUSES } from '../authz/records'
import { env } from '../config'
import { db } from '../db'
import { enqueue } from '../jobs/queue'
import { getEmbedder, logAiUsage } from './ai'
import { onRecordChange } from './record-events'
import { getRecordDetail } from './record-queries'

/** Reads the record as its own member would (private records included) — indexing only, never returned. */
function ownerView(rec: { familyId: string; memberId: string }): Actor {
  return {
    userId: 'indexer',
    familyId: rec.familyId,
    memberId: rec.memberId,
    role: 'owner',
    isPlatformAdmin: false,
    locale: 'en',
    mustChangePassword: false,
    disabled: false,
  }
}

/** Plain-text chunk input for one record (05 §3). */
export async function chunkInput(recordId: string): Promise<ChunkRecord | null> {
  const [rec] = await db().select().from(records).where(eq(records.id, recordId))
  if (!rec || !(VISIBLE_STATUSES as readonly string[]).includes(rec.status)) return null
  const [member] = await db()
    .select({ name: members.displayName, relation: members.relation })
    .from(members)
    .where(eq(members.id, rec.memberId))
  if (!member) return null
  const d = await getRecordDetail(ownerView(rec), recordId)
  const aliasRows = await db()
    .select({ id: prescriptionItems.id, aliases: drugs.aliases })
    .from(prescriptionItems)
    .innerJoin(drugs, eq(drugs.id, prescriptionItems.drugId))
    .where(eq(prescriptionItems.recordId, recordId))
  const aliases = new Map(aliasRows.filter((r) => r.aliases.length).map((r) => [r.id, r.aliases]))
  // medicines typed by hand, or linked to a row without spellings: borrow aliases of the same brand
  // ("Napa Extra" → "নাপা এক্সট্রা")
  const unlinked = d.medicines.filter((m) => !aliases.has(m.id))
  const brandOf = (m: (typeof d.medicines)[number]) =>
    (m.brand ?? m.rawText)
      .toLowerCase()
      .replace(/\s+\d.*$/, '')
      .trim()
  if (unlinked.length) {
    const names = [...new Set(unlinked.map(brandOf).filter(Boolean))]
    const rows = names.length
      ? await db()
          .select({ brand: drugs.brandName, aliases: drugs.aliases })
          .from(drugs)
          .where(inArray(sql`lower(${drugs.brandName})`, names))
      : []
    const byBrand = new Map<string, string[]>()
    for (const r of rows)
      byBrand.set(r.brand.toLowerCase(), [...new Set([...(byBrand.get(r.brand.toLowerCase()) ?? []), ...r.aliases])])
    for (const m of unlinked) {
      const a = byBrand.get(brandOf(m))
      if (a?.length) aliases.set(m.id, a)
    }
  }
  return {
    type: rec.type,
    status: rec.status,
    title: rec.title,
    recordDate: rec.recordDate,
    notes: rec.notes,
    member,
    doctor: d.doctor,
    facility: d.facility,
    episode: d.episode ? { title: d.episode.title } : null,
    complaints: d.details.complaints,
    diagnoses: d.details.diagnoses,
    medicines: d.medicines.map((m) => ({
      name: m.brand ? `${m.brand}${m.strength ? ` ${m.strength}` : ''}` : m.rawText,
      generic: m.generic,
      strength: m.strength,
      dosePattern: m.dosePattern,
      timing: m.timing,
      durationDays: m.durationDays,
      isContinuing: m.isContinuing,
      aliases: aliases.get(m.id) ?? [],
    })),
    tests: d.tests.map((t) => ({
      name: t.rawName,
      aliases: t.testName ? [t.testName.en, t.testName.bn].filter((x) => x !== t.rawName) : [],
      value: t.valueText ?? (t.valueNum !== null ? String(t.valueNum) : ''),
      unit: t.unitRaw,
      flag: t.flag,
      refLow: t.refLow,
      refHigh: t.refHigh,
    })),
    imaging: d.tests.map((t) => t.imagingFindings).find(Boolean) ?? null,
    bill: d.bill
      ? {
          vendor: d.facility?.name ?? null,
          total: d.bill.total,
          categories: [...new Set(d.bill.items.map((i) => i.category))],
        }
      : null,
    pharmacyReason: rec.type === 'pharmacy_entry' ? rec.reason : null,
    summary: d.details.summary,
  }
}

/** The words were saved without their vectors: the job is tried again, and the hourly pass picks up what is left. */
export class EmbeddingsPending extends Error {}

/**
 * Rebuild a record's chunks; removes them when the record is no longer searchable. The words are saved even when
 * the embedding service is down, so the record is found by keyword at once; the vectors follow on a later try.
 */
export async function indexRecord(recordId: string): Promise<void> {
  const input = await chunkInput(recordId)
  if (!input) {
    await db().delete(searchChunks).where(eq(searchChunks.recordId, recordId))
    return
  }
  const [rec] = await db().select().from(records).where(eq(records.id, recordId))
  if (!rec) return
  const parts = splitChunks(buildChunkText(input))
  let vectors: number[][] = []
  let pending: string | null = null
  try {
    vectors = await getEmbedder().embed(parts)
    if (vectors.length !== parts.length) throw new Error('embedding count mismatch')
  } catch (e) {
    vectors = []
    pending = e instanceof Error ? e.message : 'embedding failed'
  }
  if (!pending && env().AI_PROVIDER === 'live') {
    const chars = parts.reduce((n, p) => n + p.length, 0)
    await logAiUsage(
      { inputTokens: Math.ceil(chars / 4), outputTokens: 0, model: env().OPENAI_EMBEDDING_MODEL, provider: 'openai' },
      'embedding',
      { familyId: rec.familyId },
    )
  }
  await db().transaction(async (tx) => {
    await tx.delete(searchChunks).where(eq(searchChunks.recordId, recordId))
    await tx.insert(searchChunks).values(
      parts.map((content, i) => ({
        recordId,
        familyId: rec.familyId,
        memberId: rec.memberId,
        visibility: rec.visibility,
        status: rec.status,
        recordType: rec.type,
        recordDate: rec.recordDate,
        chunkIndex: i,
        content,
        embedding: vectors[i] ?? null,
      })),
    )
  })
  if (pending) throw new EmbeddingsPending(pending)
}

/** Records looked at by one pass of `reindexMissing`. */
const REINDEX_BATCH = 200

/**
 * Hourly: searchable records that have no search text at all (their indexing job failed for good) or whose text
 * has no vectors yet (the embedding service was down) are indexed again. Returns how many were queued.
 */
export async function reindexMissing(now: Date = clock.now()): Promise<number> {
  const rows = await db()
    .select({ id: records.id })
    .from(records)
    .where(
      and(
        inArray(records.status, [...VISIBLE_STATUSES]),
        or(
          sql`not exists (select 1 from search_chunks c where c.record_id = ${records.id})`,
          sql`exists (select 1 from search_chunks c where c.record_id = ${records.id} and c.embedding is null)`,
        ),
      ),
    )
    .limit(REINDEX_BATCH)
  // once an hour for each record, however often the pass runs
  const slot = now.toISOString().slice(0, 13)
  let queued = 0
  for (const r of rows) {
    const id = await enqueue('index_record', { recordId: r.id }, { priority: 8, dedupeKey: `reindex:${r.id}:${slot}` })
    if (id) queued++
  }
  return queued
}

/** Re-index every record of some members (rename, relation change). */
export async function reindexMembers(memberIds: string[]): Promise<void> {
  if (!memberIds.length) return
  const rows = await db().select({ id: records.id }).from(records).where(inArray(records.memberId, memberIds))
  for (const r of rows) await enqueue('index_record', { recordId: r.id }, { priority: 7 })
}

let installed = false
/** Saved records are (re)indexed by a job; deletes cascade through the foreign key. */
export function installIndexing(): void {
  if (installed) return
  installed = true
  onRecordChange(async (recordId, kind) => {
    if (kind === 'saved') await enqueue('index_record', { recordId }, { priority: 4 })
  })
}
