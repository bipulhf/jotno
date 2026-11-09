import { members } from '@jotno/db/schema/identity'
import { episodes, records } from '@jotno/db/schema/records'
import { clock } from '@jotno/shared/clock'
import type { EpisodeInput, EpisodePatchInput } from '@jotno/shared/schemas/records'
import type { EpisodeDto } from '@jotno/shared/types/records'
import { and, desc, eq, inArray, type SQL, sql } from 'drizzle-orm'
import type { z } from 'zod'
import type { Actor } from '../authz/actor'
import { canManageRecordsOf, memberForRecords, visibleRecordsWhere } from '../authz/records'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { recordChanged } from './record-events'

/** Subqueries use explicit aliases: drizzle doesn't qualify columns inside raw select expressions. */
const visibleInner = (actor: Actor) =>
  sql`r2.family_id = ${actor.familyId} and (r2.visibility = 'family' or r2.member_id = ${actor.memberId}) and r2.status in ('confirmed', 'file_only')`
const totals = (actor: Actor) => ({
  recordCount: sql<number>`(select count(*)::int from records r2 where r2.episode_id = "episodes"."id" and ${visibleInner(actor)})`,
  totalCost: sql<string>`(select coalesce(sum(b2.total_amount), 0) from bills b2 join records r2 on r2.id = b2.record_id where r2.episode_id = "episodes"."id" and ${visibleInner(actor)})`,
})

const toDto = (r: { e: typeof episodes.$inferSelect; recordCount: number; totalCost: string }): EpisodeDto => ({
  id: r.e.id,
  memberId: r.e.memberId,
  title: r.e.title,
  startDate: r.e.startDate,
  endDate: r.e.endDate,
  status: r.e.status,
  notes: r.e.notes,
  recordCount: r.recordCount,
  totalCost: Number(r.totalCost),
})

export async function listEpisodes(actor: Actor, memberId?: string): Promise<EpisodeDto[]> {
  const conds: SQL[] = [eq(episodes.familyId, actor.familyId)]
  if (memberId) conds.push(eq(episodes.memberId, memberId))
  const rows = await db()
    .select({ e: episodes, ...totals(actor) })
    .from(episodes)
    .where(and(...conds))
    .orderBy(desc(episodes.startDate))
  return rows.map(toDto)
}

export async function getEpisode(actor: Actor, id: string): Promise<EpisodeDto> {
  const [row] = await db()
    .select({ e: episodes, ...totals(actor) })
    .from(episodes)
    .where(and(eq(episodes.id, id), eq(episodes.familyId, actor.familyId)))
  if (!row) throw notFound()
  return toDto(row)
}

async function editableEpisode(actor: Actor, id: string) {
  const [e] = await db()
    .select({
      e: episodes,
      m: { id: members.id, familyId: members.familyId, userId: members.userId, role: members.role },
    })
    .from(episodes)
    .innerJoin(members, eq(members.id, episodes.memberId))
    .where(and(eq(episodes.id, id), eq(episodes.familyId, actor.familyId)))
  if (!e) throw notFound()
  if (!canManageRecordsOf(actor, e.m)) throw new AppError(403, 'FORBIDDEN', 'Cannot edit this episode')
  return e.e
}

export async function createEpisode(actor: Actor, input: z.output<typeof EpisodeInput>): Promise<EpisodeDto> {
  await memberForRecords(actor, input.memberId)
  const [e] = await db()
    .insert(episodes)
    .values({
      familyId: actor.familyId,
      memberId: input.memberId,
      title: input.title,
      startDate: input.startDate,
      endDate: input.endDate ?? null,
      status: input.status,
      notes: input.notes ?? null,
    })
    .returning({ id: episodes.id })
  return getEpisode(actor, e?.id ?? '')
}

export async function updateEpisode(
  actor: Actor,
  id: string,
  input: z.output<typeof EpisodePatchInput>,
): Promise<EpisodeDto> {
  await editableEpisode(actor, id)
  await db()
    .update(episodes)
    .set({ ...input, updatedAt: clock.now() })
    .where(eq(episodes.id, id))
  if (input.title !== undefined) await reindexEpisode(id)
  return getEpisode(actor, id)
}

export async function deleteEpisode(actor: Actor, id: string): Promise<void> {
  await editableEpisode(actor, id)
  const linked = await db().select({ id: records.id }).from(records).where(eq(records.episodeId, id))
  await db().delete(episodes).where(eq(episodes.id, id))
  for (const r of linked) await recordChanged(r.id)
}

/** Search text names the episode; re-index its records when the title changes. */
async function reindexEpisode(id: string): Promise<void> {
  const linked = await db().select({ id: records.id }).from(records).where(eq(records.episodeId, id))
  for (const r of linked) await recordChanged(r.id)
}

/** Attach records (same member, visible, editable) to an episode. */
export async function addRecordsToEpisode(actor: Actor, id: string, recordIds: string[]): Promise<void> {
  const ep = await editableEpisode(actor, id)
  const rows = await db()
    .select({ id: records.id, memberId: records.memberId })
    .from(records)
    .where(and(inArray(records.id, recordIds), visibleRecordsWhere(actor)))
  if (rows.length !== new Set(recordIds).size || rows.some((r) => r.memberId !== ep.memberId)) throw notFound()
  await db().update(records).set({ episodeId: id, updatedAt: clock.now() }).where(inArray(records.id, recordIds))
  for (const r of recordIds) await recordChanged(r)
}

export async function removeRecordFromEpisode(actor: Actor, id: string, recordId: string): Promise<void> {
  await editableEpisode(actor, id)
  const r = await db()
    .update(records)
    .set({ episodeId: null })
    .where(and(eq(records.id, recordId), eq(records.episodeId, id), visibleRecordsWhere(actor)))
    .returning({ id: records.id })
  if (!r.length) throw notFound()
  await recordChanged(recordId)
}
