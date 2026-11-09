import { recordFiles, records } from '@jotno/db/schema/records'
import { and, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import type { Actor } from '../authz/actor'
import { actorOf, requireAuth } from '../authz/guards'
import { visibleRecordsWhere } from '../authz/records'
import { db } from '../db'
import { notFound } from '../http/errors'
import { uuidParams } from '../http/params'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { presignGet } from '../storage/s3'

const Variant = z.object({
  variant: z.enum(['original', 'preview', 'thumb']).default('preview'),
  download: z.enum(['0', '1']).default('0'),
})

async function signedUrl(
  actor: Actor,
  fileId: string,
  variant: 'original' | 'preview' | 'thumb',
  download: boolean,
): Promise<string> {
  const [row] = await db()
    .select({ f: recordFiles, title: records.title, date: records.recordDate, type: records.type })
    .from(recordFiles)
    .innerJoin(records, eq(records.id, recordFiles.recordId))
    .where(and(eq(recordFiles.id, fileId), visibleRecordsWhere(actor, { includeDrafts: true })))
  if (!row) throw notFound()
  const key =
    variant === 'original'
      ? row.f.originalKey
      : variant === 'thumb'
        ? (row.f.thumbKey ?? row.f.previewKey)
        : row.f.previewKey
  if (!key) throw notFound()
  const ext = key.split('.').pop() ?? 'jpg'
  const safeTitle =
    (row.title || row.type)
      .replace(/[^\wঀ-৿ -]+/g, '')
      .trim()
      .slice(0, 60) || 'record'
  const filename = `${row.date ?? 'undated'}_${row.type}_${safeTitle}.${ext}`
  return presignGet(key, {
    attachment: download,
    filename,
    contentType: ext === 'pdf' ? 'application/pdf' : 'image/jpeg',
  })
}

export const fileRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/:id/url', uuidParams, v('query', Variant), async (c) => {
    const q = c.req.valid('query')
    return c.json({ url: await signedUrl(actorOf(c), c.req.param('id'), q.variant, q.download === '1') })
  })
  .get('/:id/raw', uuidParams, v('query', Variant), async (c) => {
    const q = c.req.valid('query')
    c.header('Cache-Control', 'private, no-store')
    return c.redirect(await signedUrl(actorOf(c), c.req.param('id'), q.variant, q.download === '1'), 302)
  })
