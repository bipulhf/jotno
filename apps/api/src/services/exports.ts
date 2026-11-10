import { exportsTable } from '@jotno/db/schema/billing'
import { members, users } from '@jotno/db/schema/identity'
import { recordFiles, records } from '@jotno/db/schema/records'
import { clock } from '@jotno/shared/clock'
import type { ExportDto } from '@jotno/shared/types/billing'
import type { RecordDetailDto } from '@jotno/shared/types/records'
import { and, asc, desc, eq, inArray, lt, type SQL } from 'drizzle-orm'
import { strToU8, zipSync } from 'fflate'
import { type Actor, isFamilyAdmin, loadActor } from '../authz/actor'
import { visibleRecordsWhere } from '../authz/records'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { enqueue } from '../jobs/queue'
import { logger } from '../logger'
import { deleteObjects, getObjectBytes, presignGet, putObject } from '../storage/s3'
import { notify } from './notify'
import { getRecordDetail } from './record-queries'

const TTL = 24 * 3_600_000
type ExportRecord = Omit<RecordDetailDto, 'files'> & { files: { path: string }[] }
type Row = typeof exportsTable.$inferSelect

const toDto = (e: Row): ExportDto => ({
  id: e.id,
  scope: e.scope,
  status: e.status,
  bytes: e.bytes,
  createdAt: e.createdAt.toISOString(),
  expiresAt: e.expiresAt?.toISOString() ?? null,
  downloadUrl: e.status === 'ready' ? `/api/v1/exports/${e.id}/download` : null,
})

/** Settings → Data → Export (01 §13). "family" is for the owner and admins; "self" for everyone. */
export async function requestExport(actor: Actor, scope: 'self' | 'family'): Promise<ExportDto> {
  if (scope === 'family' && !isFamilyAdmin(actor)) throw new AppError(403, 'FORBIDDEN', 'Only admins export the family')
  const [busy] = await db()
    .select({ id: exportsTable.id })
    .from(exportsTable)
    .where(and(eq(exportsTable.userId, actor.userId), inArray(exportsTable.status, ['queued', 'building'])))
  if (busy) throw new AppError(409, 'CONFLICT', 'An export is already being prepared')
  const [row] = await db()
    .insert(exportsTable)
    .values({ userId: actor.userId, familyId: actor.familyId, scope, createdAt: clock.now() })
    .returning()
  if (!row) throw new Error('export insert failed')
  await enqueue('build_export', { exportId: row.id }, { priority: 6 })
  return toDto(row)
}

export async function listExports(actor: Actor): Promise<ExportDto[]> {
  const rows = await db()
    .select()
    .from(exportsTable)
    .where(eq(exportsTable.userId, actor.userId))
    .orderBy(desc(exportsTable.createdAt))
    .limit(10)
  return rows.map(toDto)
}

/** Signed download (attachment), only for the owner of the export while it is valid. */
export async function exportDownloadUrl(actor: Actor, id: string): Promise<string> {
  const [e] = await db()
    .select()
    .from(exportsTable)
    .where(and(eq(exportsTable.id, id), eq(exportsTable.userId, actor.userId)))
  if (!e || e.status !== 'ready' || !e.storageKey || !e.expiresAt || e.expiresAt <= clock.now()) throw notFound()
  return presignGet(e.storageKey, {
    attachment: true,
    filename: `jotno-export-${e.createdAt.toISOString().slice(0, 10)}.zip`,
    contentType: 'application/zip',
    expiresIn: 300,
  })
}

const safe = (s: string) =>
  s
    .replace(/[^\p{L}\p{N} _-]+/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60) || 'record'

const esc = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  )

/** Human-readable offline browser of the export (01 §13): plain HTML, no scripts. */
export function exportIndexHtml(
  title: string,
  groups: { member: string; folder: string; records: ExportRecord[] }[],
): string {
  const body = groups
    .map(
      (g) =>
        `<section><h2>${esc(g.member)}</h2>${
          g.records.length
            ? `<ul>${g.records
                .map(
                  (r) =>
                    `<li><strong>${esc(r.recordDate ?? '')}</strong> · ${esc(r.type.replace('_', ' '))}${r.title ? ` · ${esc(r.title)}` : ''}${
                      r.doctor ? ` · ${esc(r.doctor.name)}` : ''
                    }${
                      r.medicines.length
                        ? `<div class="m">${r.medicines.map((m) => esc([m.brand ?? m.rawText, m.strength, m.dosePattern].filter(Boolean).join(' '))).join('<br>')}</div>`
                        : ''
                    }${
                      r.tests.length
                        ? `<div class="m">${r.tests.map((t) => esc(`${t.rawName}: ${t.valueText ?? ''} ${t.unitRaw ?? ''}`)).join('<br>')}</div>`
                        : ''
                    }${r.files.map((f, i) => ` <a href="${esc(f.path)}">page ${i + 1}</a>`).join('')}</li>`,
                )
                .join('')}</ul>`
            : '<p>—</p>'
        }</section>`,
    )
    .join('')
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:24px auto;padding:0 16px;color:#13201f}h1{font-size:22px}h2{font-size:18px;border-bottom:1px solid #d5dddc;padding-bottom:4px;margin-top:28px}li{margin:10px 0}.m{color:#4b5b59;font-size:14px}a{color:#0b6672}</style></head><body><h1>${esc(title)}</h1><p>records.json has every detail. Files are in each member's folder.</p>${body}</body></html>`
}

/** `build_export` job: originals + records.json + index.html in one ZIP; push when ready. */
export async function buildExport(exportId: string): Promise<void> {
  const [e] = await db().select().from(exportsTable).where(eq(exportsTable.id, exportId))
  if (!e || e.status !== 'queued') return
  await db().update(exportsTable).set({ status: 'building' }).where(eq(exportsTable.id, e.id))
  try {
    const actor = await loadActor(e.userId)
    if (!actor) throw new Error('user gone')
    const ms = await db()
      .select()
      .from(members)
      .where(e.scope === 'self' ? eq(members.id, actor.memberId) : eq(members.familyId, actor.familyId))
      .orderBy(asc(members.createdAt))
    const zip: Record<string, Uint8Array> = {}
    const all: Record<string, unknown> = {}
    const groups: Parameters<typeof exportIndexHtml>[1] = []
    for (const m of ms) {
      const folder = safe(m.displayName)
      const ids = await db()
        .select({ id: records.id })
        .from(records)
        .where(and(visibleRecordsWhere(actor), eq(records.memberId, m.id)) as SQL)
        .orderBy(asc(records.recordDate))
      const recs: ExportRecord[] = []
      for (const { id } of ids) {
        const d = await getRecordDetail(actor, id)
        const files = await db()
          .select()
          .from(recordFiles)
          .where(eq(recordFiles.recordId, id))
          .orderBy(asc(recordFiles.pageIndex))
        const paths: { path: string }[] = []
        for (const f of files) {
          const ext = f.originalKey.split('.').pop() ?? 'jpg'
          const path = `${folder}/${d.recordDate ?? 'undated'}_${d.type}_${safe(d.title || d.type)}${files.length > 1 ? `_p${f.pageIndex + 1}` : ''}.${ext}`
          zip[path] = await getObjectBytes(f.originalKey)
          paths.push({ path })
        }
        recs.push({ ...d, files: paths })
      }
      all[m.displayName] = {
        member: {
          name: m.displayName,
          dob: m.dob,
          sex: m.sex,
          bloodGroup: m.bloodGroup,
          allergies: m.allergies,
          conditions: m.conditions,
        },
        records: recs,
      }
      groups.push({ member: m.displayName, folder, records: recs })
    }
    const [u] = await db().select({ name: users.name, locale: users.locale }).from(users).where(eq(users.id, e.userId))
    const title = `Jotno export · ${u?.name ?? ''} · ${clock.now().toISOString().slice(0, 10)}`
    zip['records.json'] = strToU8(JSON.stringify(all, null, 2))
    zip['index.html'] = strToU8(exportIndexHtml(title, groups))
    const bytes = zipSync(zip, { level: 6 })
    const key = `exports/${e.id}.zip`
    await putObject(key, bytes, 'application/zip')
    await db()
      .update(exportsTable)
      .set({ status: 'ready', storageKey: key, bytes: bytes.length, expiresAt: new Date(clock.nowMs() + TTL) })
      .where(eq(exportsTable.id, e.id))
    const bn = u?.locale !== 'en'
    await notify(e.userId, {
      title: bn ? 'এক্সপোর্ট তৈরি' : 'Your export is ready',
      body: bn ? '২৪ ঘণ্টার মধ্যে নামিয়ে নিন।' : 'Download it within 24 hours.',
      url: '/app/settings/data',
      tag: `export-${e.id}`,
    })
  } catch (err) {
    logger().warn('export failed', { exportId, err: err instanceof Error ? err.message : 'error' })
    await db().update(exportsTable).set({ status: 'failed' }).where(eq(exportsTable.id, e.id))
  }
}

/** Hourly: ready exports older than 24 h lose their file. */
export async function expireExports(): Promise<void> {
  const old = await db()
    .select()
    .from(exportsTable)
    .where(and(eq(exportsTable.status, 'ready'), lt(exportsTable.expiresAt, clock.now())))
  if (!old.length) return
  await deleteObjects(old.map((e) => e.storageKey).filter((k): k is string => Boolean(k))).catch(() => {})
  await db()
    .update(exportsTable)
    .set({ status: 'expired', storageKey: null })
    .where(
      inArray(
        exportsTable.id,
        old.map((e) => e.id),
      ),
    )
}
