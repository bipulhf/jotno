import { recordFiles, records } from '@jotno/db/schema/records'
import { clock } from '@jotno/shared/clock'
import { and, eq, inArray, lt } from 'drizzle-orm'
import { db } from '../db'
import { deleteObjects } from '../storage/s3'

export async function deleteObjectsJob(payload: Record<string, unknown>): Promise<void> {
  const keys = Array.isArray(payload.keys) ? payload.keys.filter((k): k is string => typeof k === 'string') : []
  if (keys.length) await deleteObjects(keys)
}

/** Hourly: drafts stuck in `uploading` for > 24 h lose their objects and rows (03 §6). */
export async function cleanupJob(): Promise<void> {
  const cutoff = new Date(clock.nowMs() - 24 * 3_600_000)
  const stale = await db()
    .select({ id: records.id })
    .from(records)
    .where(and(eq(records.status, 'uploading'), lt(records.createdAt, cutoff)))
  if (!stale.length) return
  const ids = stale.map((r) => r.id)
  const files = await db()
    .select({ k: recordFiles.originalKey })
    .from(recordFiles)
    .where(inArray(recordFiles.recordId, ids))
  await deleteObjects(files.map((f) => f.k)).catch(() => {})
  await db().delete(records).where(inArray(records.id, ids))
}
