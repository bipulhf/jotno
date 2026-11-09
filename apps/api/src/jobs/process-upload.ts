import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { families } from '@jotno/db/schema/identity'
import { recordFiles, records } from '@jotno/db/schema/records'
import { clock } from '@jotno/shared/clock'
import { MAX_PAGES } from '@jotno/shared/schemas/records'
import { asc, eq, sql } from 'drizzle-orm'
import sharp, { type Sharp } from 'sharp'
import { db } from '../db'
import { logger } from '../logger'
import { fileKey } from '../storage/keys'
import { sniffMime } from '../storage/magic'
import { deleteObjects, getObjectBytes, putObject } from '../storage/s3'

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

/** Rasterize a PDF to JPEG pages with poppler's pdftoppm (150 dpi). */
export async function rasterizePdf(pdf: Uint8Array, maxPages = MAX_PAGES): Promise<Uint8Array[]> {
  const dir = await mkdtemp(join(tmpdir(), 'jt-pdf-'))
  try {
    await writeFile(join(dir, 'in.pdf'), pdf)
    const p = Bun.spawn(
      [
        'pdftoppm',
        '-r',
        '150',
        '-jpeg',
        '-jpegopt',
        'quality=85',
        '-l',
        String(maxPages + 1),
        join(dir, 'in.pdf'),
        join(dir, 'p'),
      ],
      { stderr: 'pipe' },
    )
    if ((await p.exited) !== 0) throw new Error('pdftoppm failed')
    const pages = (await readdir(dir)).filter((f) => f.startsWith('p') && f.endsWith('.jpg')).sort()
    // read before `finally` removes the directory (a returned, un-awaited promise would race the cleanup)
    const out: Uint8Array[] = []
    for (const f of pages) out.push(new Uint8Array(await readFile(join(dir, f))))
    return out
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

class BadFile extends Error {}

/** After variants exist: the AI step (phase 3). Until then documents are saved as files only. */
export let afterFilesReady: (recordId: string) => Promise<void> = async (recordId) => {
  await db()
    .update(records)
    .set({
      status: 'file_only',
      extractionMeta: sql`coalesce(${records.extractionMeta}, '{}'::jsonb) || '{"reason":"ai_pending"}'::jsonb`,
      updatedAt: clock.now(),
    })
    .where(eq(records.id, recordId))
}
export function setAfterFilesReady(fn: (recordId: string) => Promise<void>): void {
  afterFilesReady = fn
}

export async function processUpload(payload: Record<string, unknown>): Promise<void> {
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
        const normalised = await normaliseOriginal(bytes, { enhanced, isJpeg: sniffed === 'image/jpeg' })
        let key = f.originalKey
        let size = bytes.length
        if (normalised) {
          key = fileKey(rec.familyId, rec.id, f.id, 'original', 'jpg')
          await putObject(key, normalised, 'image/jpeg')
          newKeys.push(key)
          if (key !== f.originalKey) await deleteObjects([f.originalKey])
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
      const v = await makeVariants(p.bytes)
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
    // seeds that already hold confirmed data pass `skipAi` (test scenarios only)
    if (payload.skipAi !== true) await afterFilesReady(rec.id)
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
    throw e
  }
}
