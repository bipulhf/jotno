import { families } from '@jotno/db/schema/identity'
import { recordFiles, records } from '@jotno/db/schema/records'
import { clock } from '@jotno/shared/clock'
import { quotaPeriod } from '@jotno/shared/plan-limits'
import type { UploadInitInput } from '@jotno/shared/schemas/records'
import type { UploadInitResult } from '@jotno/shared/types/records'
import { and, eq, inArray, sql } from 'drizzle-orm'
import type { z } from 'zod'
import { LIMITS, takeToken } from '../auth/rate-limit'
import type { Actor } from '../authz/actor'
import { memberForRecords } from '../authz/records'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { enqueue } from '../jobs/queue'
import { extFor, fileKey } from '../storage/keys'
import { headObject, presignPut } from '../storage/s3'
import { familyPlan } from './plans'
import { refundQuota, takeQuota } from './quota'

type Init = z.output<typeof UploadInitInput>

export async function assertStorageFor(familyId: string, extraBytes: number): Promise<void> {
  const [fam] = await db().select({ used: families.storageBytes }).from(families).where(eq(families.id, familyId))
  // uploads still on their way count too, or many could be started at once past the limit
  const [pending] = await db()
    .select({ bytes: sql<number>`coalesce(sum(${recordFiles.bytesTotal}), 0)::float8` })
    .from(recordFiles)
    .innerJoin(records, eq(records.id, recordFiles.recordId))
    .where(and(eq(records.familyId, familyId), inArray(records.status, ['uploading', 'processing'])))
  const plan = await familyPlan(familyId)
  if ((fam?.used ?? 0) + (pending?.bytes ?? 0) + extraBytes > plan.limits.storage_mb * 1024 * 1024) {
    throw new AppError(409, 'STORAGE_LIMIT', 'Storage full')
  }
}

/** Split files into documents: PDFs are always their own document; images follow `grouping`. */
export function groupFiles<T extends { mime: string }>(files: T[], grouping: 'one' | 'separate'): T[][] {
  const pdfs = files.filter((f) => f.mime === 'application/pdf').map((f) => [f])
  const images = files.filter((f) => f.mime !== 'application/pdf')
  const imageDocs = grouping === 'one' ? (images.length ? [images] : []) : images.map((f) => [f])
  return [...imageDocs, ...pdfs]
}

export async function initUpload(actor: Actor, input: Init): Promise<UploadInitResult> {
  const member = await memberForRecords(actor, input.memberId)
  const total = input.files.reduce((a, f) => a + f.size, 0)
  await assertStorageFor(actor.familyId, total)
  const docs = groupFiles(input.files, input.grouping)
  const wait = await takeToken(`uploads:${actor.userId}`, LIMITS.uploadsPerUser.limit, LIMITS.uploadsPerUser.windowMs)
  if (wait) throw new AppError(429, 'RATE_LIMITED', 'Too many uploads', { retryAfterSec: wait })
  // a lifetime plan (Free) counts every uploaded document and stops uploads at its allowance; the document is
  // paid for here, so reading it later doesn't count again (`prepaid`)
  const plan = await familyPlan(actor.familyId)
  const prepaid = quotaPeriod(plan.limits) === 'lifetime'
  if (prepaid && !(await takeQuota(actor.familyId, 'ai_uploads', docs.length)))
    throw new AppError(409, 'DOCUMENT_LIMIT', 'Document limit reached')
  const now = clock.now()
  const out: UploadInitResult['records'] = []
  try {
    await db().transaction(async (tx) => {
      for (const doc of docs) {
        const [rec] = await tx
          .insert(records)
          .values({
            familyId: actor.familyId,
            memberId: member.id,
            type: input.typeHint ?? 'other',
            status: 'uploading',
            source: 'upload',
            typeHint: input.typeHint ?? null,
            extractionMeta: prepaid ? { enhanced: input.enhanced, prepaid: true } : { enhanced: input.enhanced },
            createdByUserId: actor.userId,
            createdAt: now,
            updatedAt: now,
          })
          .returning({ id: records.id })
        if (!rec) throw new Error('record insert failed')
        const files: UploadInitResult['records'][number]['files'] = []
        for (const [i, f] of doc.entries()) {
          const fileId = crypto.randomUUID()
          const key = fileKey(actor.familyId, rec.id, fileId, 'original', extFor(f.mime))
          await tx.insert(recordFiles).values({
            id: fileId,
            recordId: rec.id,
            pageIndex: i,
            originalName: f.name,
            mime: f.mime,
            originalKey: key,
            bytesTotal: f.size,
          })
          files.push({
            fileId,
            name: f.name,
            putUrl: await presignPut(key, f.mime, f.size),
            headers: { 'content-type': f.mime },
          })
        }
        out.push({ recordId: rec.id, files })
      }
    })
  } catch (e) {
    if (prepaid) await refundQuota(actor.familyId, 'ai_uploads', docs.length)
    throw e
  }
  return { records: out }
}

/** Verify each object arrived with the declared size, then queue processing. */
export async function completeUpload(actor: Actor, recordIds: string[]): Promise<{ recordIds: string[] }> {
  const recs = await db()
    .select()
    .from(records)
    .where(
      and(
        inArray(records.id, recordIds),
        eq(records.familyId, actor.familyId),
        eq(records.createdByUserId, actor.userId),
      ),
    )
  if (recs.length !== new Set(recordIds).size) throw notFound()
  for (const r of recs) {
    if (r.status !== 'uploading') continue
    const files = await db().select().from(recordFiles).where(eq(recordFiles.recordId, r.id))
    for (const f of files) {
      const head = await headObject(f.originalKey)
      if (!head || head.size !== f.bytesTotal)
        throw new AppError(400, 'BAD_REQUEST', 'Upload incomplete', { field: f.originalName })
    }
    await db().update(records).set({ status: 'processing', updatedAt: clock.now() }).where(eq(records.id, r.id))
    await enqueue('process_upload', { recordId: r.id }, { dedupeKey: `process_upload:${r.id}`, priority: 2 })
  }
  return { recordIds }
}
