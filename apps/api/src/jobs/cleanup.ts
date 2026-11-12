import { phoneCodes } from '@jotno/db/schema/identity'
import { recordFiles, records } from '@jotno/db/schema/records'
import { clock } from '@jotno/shared/clock'
import { and, eq, inArray, lt } from 'drizzle-orm'
import { pruneRateLimits } from '../auth/rate-limit'
import { db } from '../db'
import { refundQuota } from '../services/quota'
import { deleteObjects } from '../storage/s3'
import { failStaleUploads } from './process-upload'

export async function deleteObjectsJob(payload: Record<string, unknown>): Promise<void> {
  const keys = Array.isArray(payload.keys) ? payload.keys.filter((k): k is string => typeof k === 'string') : []
  if (keys.length) await deleteObjects(keys)
}

/** Hourly: drafts stuck in `uploading` for > 24 h lose their objects and rows (03 §6). */
export async function cleanupJob(): Promise<void> {
  await pruneRateLimits()
  await failStaleUploads()
  await db()
    .delete(phoneCodes)
    .where(lt(phoneCodes.expiresAt, new Date(clock.nowMs() - 24 * 3_600_000)))
  const cutoff = new Date(clock.nowMs() - 24 * 3_600_000)
  const stale = await db()
    .select({ id: records.id, familyId: records.familyId, meta: records.extractionMeta })
    .from(records)
    .where(and(eq(records.status, 'uploading'), lt(records.createdAt, cutoff)))
  if (!stale.length) return
  const ids = stale.map((r) => r.id)
  // an upload that never arrived gives its document back to a lifetime plan's allowance
  const prepaid = new Map<string, number>()
  for (const r of stale)
    if ((r.meta as { prepaid?: boolean } | null)?.prepaid) prepaid.set(r.familyId, (prepaid.get(r.familyId) ?? 0) + 1)
  for (const [familyId, n] of prepaid) await refundQuota(familyId, 'ai_uploads', n)
  const files = await db()
    .select({ k: recordFiles.originalKey })
    .from(recordFiles)
    .where(inArray(recordFiles.recordId, ids))
  await deleteObjects(files.map((f) => f.k)).catch(() => {})
  await db().delete(records).where(inArray(records.id, ids))
}
