import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { families } from '@jotno/db/schema/identity'
import { recordFiles, records } from '@jotno/db/schema/records'
import { clock } from '@jotno/shared/clock'
import { MAX_PAGES } from '@jotno/shared/schemas/records'
import { and, asc, eq, lt, sql } from 'drizzle-orm'
import sharp, { type Sharp } from 'sharp'
import { db } from '../db'
import { logger } from '../logger'
import { refundQuota } from '../services/quota'
import { fileKey } from '../storage/keys'
import { sniffMime } from '../storage/magic'
import { deleteObjects, getObjectBytes, putObject } from '../storage/s3'
import type { JobRow } from './queue'

/** Owner instruction: originals and variants are JPEG; preview stays sharp for handwriting. */
export const ORIGINAL_MAX = 2400
export const PREVIEW = { size: 1280, quality: 85 }
export const THUMB = { size: 400, quality: 80 }

const jpeg = (img: Sharp, quality: number) => img.jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:4:4' })

export async function makeVariants(
  input: Uint8Array,
): Promise<{ preview: Buffer; thumb: Buffer; width: number; height: number }> {
  const base = sharp(input).rotate()
  const meta = await base.metadata()
  const preview = await jpeg(
    base.clone().resize({ width: PREVIEW.size, height: PREVIEW.size, fit: 'inside', withoutEnlargement: true }),
    PREVIEW.quality,
  ).toBuffer()
  const thumb = await jpeg(
    base.clone().resize({ width: THUMB.size, height: THUMB.size, fit: 'inside', withoutEnlargement: true }),
    THUMB.quality,
  ).toBuffer()
  return {
    preview,
    thumb,
    width: meta.autoOrient?.width ?? meta.width ?? 0,
    height: meta.autoOrient?.height ?? meta.height ?? 0,
  }
}

/** Normalise an image original to a ≤2400 px JPEG; light contrast normalisation when the device didn't enhance it. */
export async function normaliseOriginal(
  input: Uint8Array,
  opts: { enhanced: boolean; isJpeg: boolean },
): Promise<Buffer | null> {
  const meta = await sharp(input).metadata()
  const long = Math.max(meta.width ?? 0, meta.height ?? 0)
  if (opts.isJpeg && opts.enhanced && long <= ORIGINAL_MAX && !meta.exif) return null
  let img = sharp(input)
    .rotate()
    .resize({ width: ORIGINAL_MAX, height: ORIGINAL_MAX, fit: 'inside', withoutEnlargement: true })
  if (!opts.enhanced) img = img.normalise({ lower: 1, upper: 99 })
  return jpeg(img, 82).toBuffer()
}

const PDF_DPI = 150
const PDF_TOOL_TIMEOUT_MS = 60_000

/**
 * Resolution that keeps the largest of the first pages within ORIGINAL_MAX pixels: a PDF may declare pages many
 * metres wide, which at 150 dpi would need gigabytes of memory to draw.
 */
async function safePdfDpi(file: string, pages: number): Promise<number> {
  const p = Bun.spawn(['pdfinfo', '-f', '1', '-l', String(pages), file], {
    stdout: 'pipe',
    stderr: 'ignore',
    timeout: PDF_TOOL_TIMEOUT_MS,
  })
  const text = await new Response(p.stdout).text()
  if ((await p.exited) !== 0) throw new BadFile('unreadable pdf')
  let longest = 0
  for (const m of text.matchAll(/^Page\s+\d+\s+size:\s+([\d.]+)\s+x\s+([\d.]+)\s+pts/gm)) {
    longest = Math.max(longest, Number(m[1]), Number(m[2]))
  }
  if (!(longest > 0)) throw new BadFile('unreadable pdf')
  return Math.max(4, Math.min(PDF_DPI, Math.floor((ORIGINAL_MAX * 72) / longest)))
}

/** Rasterize a PDF to JPEG pages with poppler's pdftoppm (150 dpi, less for oversized pages). */
export async function rasterizePdf(pdf: Uint8Array, maxPages = MAX_PAGES): Promise<Uint8Array[]> {
  const dir = await mkdtemp(join(tmpdir(), 'jt-pdf-'))
  try {
    await writeFile(join(dir, 'in.pdf'), pdf)
    const dpi = await safePdfDpi(join(dir, 'in.pdf'), maxPages + 1)
    const p = Bun.spawn(
      [
        'pdftoppm',
        '-r',
        String(dpi),
        '-jpeg',
        '-jpegopt',
        'quality=85',
        '-l',
        String(maxPages + 1),
        join(dir, 'in.pdf'),
        join(dir, 'p'),
      ],
      // output is not read, so it must not be piped (a full pipe would block the tool); a stuck run is killed
      { stdout: 'ignore', stderr: 'ignore', timeout: PDF_TOOL_TIMEOUT_MS },
    )
    if ((await p.exited) !== 0) throw new BadFile('unreadable pdf')
    const pages = (await readdir(dir)).filter((f) => f.startsWith('p') && f.endsWith('.jpg')).sort()
    // read before `finally` removes the directory (a returned, un-awaited promise would race the cleanup)
    const out: Uint8Array[] = []
    for (const f of pages) out.push(new Uint8Array(await readFile(join(dir, f))))
    return out
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

export class BadFile extends Error {}

/** A file with the right signature can still be undecodable; that is the file's fault, not a reason to retry. */
async function decoding<T>(work: Promise<T>): Promise<T> {
  try {
    return await work
  } catch (e) {
    if (e instanceof BadFile) throw e
    throw new BadFile('undecodable image')
  }
}

/**
 * Processing gave up for a reason that is not the file's fault: the document stays (as failed, in the review
 * inbox) and its uploaded bytes count towards the family's storage.
 */
export async function failUpload(recordId: string): Promise<void> {
  let charged: string | null = null
  await db().transaction(async (tx) => {
    const [rec] = await tx.select().from(records).where(eq(records.id, recordId)).for('update')
    if (rec?.status !== 'processing') return
    const files = await tx
      .select({ bytes: recordFiles.bytesTotal })
      .from(recordFiles)
      .where(eq(recordFiles.recordId, recordId))
    const total = files.reduce((a, f) => a + (f.bytes ?? 0), 0)
    // a reading that was counted and then lost with its worker is given back
    charged = (rec.extractionMeta as { charged?: boolean } | null)?.charged === true ? rec.familyId : null
    await tx
      .update(records)
      .set({
        status: 'failed',
        fileBytes: total,
        extractionMeta: sql`(coalesce(${records.extractionMeta}, '{}'::jsonb) - 'charged') || '{"reason":"error"}'::jsonb`,
        updatedAt: clock.now(),
      })
      .where(eq(records.id, recordId))
    await tx
      .update(families)
      .set({ storageBytes: sql`${families.storageBytes} + ${total - rec.fileBytes}` })
      .where(eq(families.id, rec.familyId))
  })
  if (charged) await refundQuota(charged, 'ai_uploads')
}

/** Hourly: documents left in `processing` with no job to finish them (the job row failed or was lost). */
export async function failStaleUploads(): Promise<number> {
  const cutoff = new Date(clock.nowMs() - 3_600_000)
  const stale = await db()
    .select({ id: records.id })
    .from(records)
    .where(
      and(
        eq(records.status, 'processing'),
        lt(records.updatedAt, cutoff),
        sql`not exists (select 1 from jobs j where j.dedupe_key = 'process_upload:' || ${records.id}::text and j.status in ('queued', 'running'))`,
      ),
    )
  for (const r of stale) await failUpload(r.id)
  return stale.length
}

/** After variants exist: the AI step (phase 3). Until then documents are saved as files only. */
export let afterFilesReady: (recordId: string, signal?: AbortSignal) => Promise<void> = async (recordId) => {
  await db()
    .update(records)
    .set({
      status: 'file_only',
      extractionMeta: sql`coalesce(${records.extractionMeta}, '{}'::jsonb) || '{"reason":"ai_pending"}'::jsonb`,
      updatedAt: clock.now(),
    })
    .where(eq(records.id, recordId))
}
export function setAfterFilesReady(fn: (recordId: string, signal?: AbortSignal) => Promise<void>): void {
  afterFilesReady = fn
}

export async function processUpload(
  payload: Record<string, unknown>,
  job?: JobRow,
  signal?: AbortSignal,
): Promise<void> {
  const recordId = String(payload.recordId)
  const [rec] = await db().select().from(records).where(eq(records.id, recordId))
  if (rec?.status !== 'processing') return
  const files = await db()
    .select()
    .from(recordFiles)
    .where(eq(recordFiles.recordId, recordId))
    .orderBy(asc(recordFiles.pageIndex))
  const enhanced = (rec.extractionMeta as { enhanced?: boolean } | null)?.enhanced === true
  const newKeys: string[] = []
  // originals replaced by a normalised copy under another key; removed only once the new rows are saved
  const replaced: string[] = []
  let saved = false
  try {
    const pages: {
      fileId: string
      originalKey: string
      originalName: string
      mime: string
      sourcePage: number | null
      bytes: Uint8Array
      originalBytes: number
    }[] = []
    for (const f of files) {
      const bytes = await getObjectBytes(f.originalKey)
      const sniffed = sniffMime(bytes)
      if (!sniffed) throw new BadFile('unsupported file content')
      if (sniffed === 'application/pdf') {
        const rendered = await rasterizePdf(bytes)
        if (rendered.length > MAX_PAGES) throw new BadFile('too many pages')
        for (const [i, page] of rendered.entries()) {
          pages.push({
            fileId: i === 0 ? f.id : crypto.randomUUID(),
            originalKey: f.originalKey,
            originalName: f.originalName,
            mime: 'application/pdf',
            sourcePage: i + 1,
            bytes: page,
            originalBytes: i === 0 ? bytes.length : 0,
          })
        }
      } else {
        const normalised = await decoding(normaliseOriginal(bytes, { enhanced, isJpeg: sniffed === 'image/jpeg' }))
        let key = f.originalKey
        let size = bytes.length
        if (normalised) {
          key = fileKey(rec.familyId, rec.id, f.id, 'original', 'jpg')
          await putObject(key, normalised, 'image/jpeg')
          newKeys.push(key)
          if (key !== f.originalKey) replaced.push(f.originalKey)
          size = normalised.length
        }
        pages.push({
          fileId: f.id,
          originalKey: key,
          originalName: f.originalName,
          mime: 'image/jpeg',
          sourcePage: null,
          bytes: normalised ?? bytes,
          originalBytes: size,
        })
      }
    }
    if (pages.length > MAX_PAGES) throw new BadFile('too many pages')
    const rows: (typeof recordFiles.$inferInsert)[] = []
    for (const [i, p] of pages.entries()) {
      const v = await decoding(makeVariants(p.bytes))
      const previewKey = fileKey(rec.familyId, rec.id, p.fileId, 'preview', 'jpg')
      const thumbKey = fileKey(rec.familyId, rec.id, p.fileId, 'thumb', 'jpg')
      await putObject(previewKey, v.preview, 'image/jpeg')
      await putObject(thumbKey, v.thumb, 'image/jpeg')
      newKeys.push(previewKey, thumbKey)
      rows.push({
        id: p.fileId,
        recordId: rec.id,
        pageIndex: i,
        originalName: p.originalName,
        mime: p.mime,
        originalKey: p.originalKey,
        previewKey,
        thumbKey,
        width: v.width,
        height: v.height,
        bytesTotal: p.originalBytes + v.preview.length + v.thumb.length,
        sourcePage: p.sourcePage,
      })
    }
    const totalBytes = rows.reduce((a, r) => a + (r.bytesTotal ?? 0), 0)
    await db().transaction(async (tx) => {
      await tx.delete(recordFiles).where(eq(recordFiles.recordId, rec.id))
      await tx.insert(recordFiles).values(rows)
      await tx.update(records).set({ fileBytes: totalBytes, updatedAt: clock.now() }).where(eq(records.id, rec.id))
      await tx
        .update(families)
        .set({ storageBytes: sql`${families.storageBytes} + ${totalBytes - rec.fileBytes}` })
        .where(eq(families.id, rec.familyId))
    })
    saved = true
    if (replaced.length) await deleteObjects(replaced).catch(() => {})
    // seeds that already hold confirmed data pass `skipAi` (test scenarios only)
    if (payload.skipAi !== true) await afterFilesReady(rec.id, signal)
  } catch (e) {
    if (e instanceof BadFile) {
      logger().warn('upload rejected', { recordId, reason: e.message })
      await deleteObjects([...files.map((f) => f.originalKey), ...newKeys]).catch(() => {})
      await db()
        .update(records)
        .set({
          status: 'failed',
          extractionMeta: { enhanced, reason: e.message === 'too many pages' ? 'too_many_pages' : 'bad_file' },
          updatedAt: clock.now(),
        })
        .where(eq(records.id, recordId))
      return
    }
    // objects written by this attempt are not referenced yet (an original overwritten in place is kept)
    if (!saved) {
      const originals = new Set(files.map((f) => f.originalKey))
      await deleteObjects(newKeys.filter((k) => !originals.has(k))).catch(() => {})
    }
    if (job && job.attempts >= job.maxAttempts) {
      await failUpload(recordId)
      return
    }
    throw e
  }
}
