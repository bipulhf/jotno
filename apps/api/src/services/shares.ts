import type { SummaryInput } from '@jotno/ai/types'
import { members } from '@jotno/db/schema/identity'
import { recordFiles, records } from '@jotno/db/schema/records'
import { shares } from '@jotno/db/schema/sharing'
import { clock } from '@jotno/shared/clock'
import { addMonths, ageInYears, toLocalDate } from '@jotno/shared/dates'
import { type CreateShareInput, SHARE_EXPIRY } from '@jotno/shared/schemas/sharing'
import type { RecordDetailDto } from '@jotno/shared/types/records'
import type { CreatedShareDto, PublicShareDto, PublicShareRecord, ShareDto } from '@jotno/shared/types/sharing'
import { and, desc, eq, inArray, isNull, type SQL, sql } from 'drizzle-orm'
import { randomToken, sha256 } from '../auth/tokens'
import { type Actor, loadActor } from '../authz/actor'
import { canManageRecordsOf, visibleRecordsWhere } from '../authz/records'
import { env } from '../config'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { enqueue } from '../jobs/queue'
import { logger } from '../logger'
import { presignGet } from '../storage/s3'
import { getSummarizer, isAiReady, logAiUsage } from './ai'
import { familyMember } from './labs'
import { memberMedicines } from './medicines'
import { refundQuota, takeQuota } from './quota'
import { getRecordDetail } from './record-queries'

type ShareRow = typeof shares.$inferSelect

const statusOf = (s: ShareRow, now: Date): ShareDto['status'] =>
  s.revokedAt ? 'revoked' : s.expiresAt <= now ? 'expired' : 'active'

function toDto(actor: Actor, s: ShareRow, createdByName: string | null): ShareDto {
  return {
    id: s.id,
    memberId: s.memberId,
    recordCount: s.recordIds.length,
    includeSummary: s.includeSummary,
    summaryStatus: s.summaryStatus,
    createdAt: s.createdAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
    revokedAt: s.revokedAt?.toISOString() ?? null,
    viewCount: s.viewCount,
    lastViewedAt: s.lastViewedAt?.toISOString() ?? null,
    status: statusOf(s, clock.now()),
    createdByName,
    canRevoke: s.createdByUserId === actor.userId || actor.role === 'owner' || actor.role === 'admin',
  }
}

/** Share with a doctor (01 §9): records the actor can see, for one member; the summary costs 1 AI question. */
export async function createShare(actor: Actor, input: CreateShareInput): Promise<CreatedShareDto> {
  const member = await familyMember(actor, input.memberId)
  if (!canManageRecordsOf(actor, member)) throw new AppError(403, 'FORBIDDEN', 'Cannot share for this member')
  const ids = [...new Set(input.recordIds)]
  const found = await db()
    .select({ id: records.id })
    .from(records)
    .where(and(visibleRecordsWhere(actor), eq(records.memberId, member.id), inArray(records.id, ids)) as SQL)
  if (found.length !== ids.length) throw notFound()
  if (input.includeSummary && !isAiReady()) throw new AppError(503, 'AI_NOT_CONFIGURED', 'AI is not configured')
  if (input.includeSummary && !(await takeQuota(actor.familyId, 'ai_questions')))
    throw new AppError(429, 'AI_QUESTION_LIMIT', 'AI question limit reached')
  const token = randomToken(16)
  const now = clock.now()
  const [row] = await db()
    .insert(shares)
    .values({
      familyId: actor.familyId,
      memberId: member.id,
      createdByUserId: actor.userId,
      tokenHash: sha256(token),
      recordIds: ids,
      includeSummary: input.includeSummary,
      summaryStatus: input.includeSummary ? 'pending' : 'none',
      expiresAt: new Date(now.getTime() + SHARE_EXPIRY[input.expiresIn]),
      createdAt: now,
    })
    .returning()
  if (!row) throw new Error('share insert failed')
  if (input.includeSummary) await enqueue('share_summary', { shareId: row.id }, { priority: 2, maxAttempts: 1 })
  const [me] = await db().select({ name: members.displayName }).from(members).where(eq(members.id, actor.memberId))
  return { share: toDto(actor, row, me?.name ?? null), url: `${env().APP_URL}/s/${token}`, token }
}

/** Shares of one member that the actor may see: everyone sees shares in the family; private records stay hidden in counts. */
export async function listShares(actor: Actor, memberId: string): Promise<ShareDto[]> {
  await familyMember(actor, memberId)
  const rows = await db()
    .select({ s: shares, name: members.displayName })
    .from(shares)
    .leftJoin(members, eq(members.userId, shares.createdByUserId))
    .where(and(eq(shares.familyId, actor.familyId), eq(shares.memberId, memberId)))
    .orderBy(desc(shares.createdAt))
  return rows.map((r) => toDto(actor, r.s, r.name))
}

/** The creator or a family admin can revoke; the link stops working at once. */
export async function revokeShare(actor: Actor, id: string): Promise<void> {
  const [s] = await db()
    .select()
    .from(shares)
    .where(and(eq(shares.id, id), eq(shares.familyId, actor.familyId)))
  if (!s) throw notFound()
  const admin = actor.role === 'owner' || actor.role === 'admin'
  if (s.createdByUserId !== actor.userId && !admin) throw new AppError(403, 'FORBIDDEN', 'Not your share')
  if (!s.revokedAt) await db().update(shares).set({ revokedAt: clock.now() }).where(eq(shares.id, id))
}

/**
 * Resolve a public token to a live share and the creator's view of it. The creator's current access
 * decides what the doctor sees: a record they can no longer see drops out.
 */
async function liveShare(token: string): Promise<{ s: ShareRow; actor: Actor } | null> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null
  const [s] = await db()
    .select()
    .from(shares)
    .where(eq(shares.tokenHash, sha256(token)))
  if (!s || statusOf(s, clock.now()) !== 'active' || !s.createdByUserId) return null
  const actor = await loadActor(s.createdByUserId)
  if (!actor || actor.disabled || actor.familyId !== s.familyId) return null
  return { s, actor }
}

const flagMark: Record<string, string> = { high: 'H', low: 'L', abnormal: 'abnormal' }

/** Short structured lines for the doctor — copied facts, no AI text. */
export function recordLines(d: RecordDetailDto): string[] {
  const out: string[] = []
  if (d.details.diagnoses.length) out.push(`Diagnosis: ${d.details.diagnoses.join(', ')}`)
  for (const m of d.medicines) {
    const name = m.brand ? `${m.brand}${m.strength ? ` ${m.strength}` : ''}` : m.rawText
    const course = m.isContinuing ? 'continue' : m.durationDays ? `${m.durationDays} days` : null
    out.push([name, m.dosePattern, course].filter(Boolean).join(' — '))
  }
  for (const t of d.tests) {
    const value = t.valueNum !== null ? `${t.valueNum}${t.unitRaw ? ` ${t.unitRaw}` : ''}` : (t.valueText ?? '')
    const range = t.refText ?? (t.refLow !== null || t.refHigh !== null ? `${t.refLow ?? ''}–${t.refHigh ?? ''}` : null)
    const flag = flagMark[t.flag]
    out.push(
      `${t.testName?.en ?? t.rawName}: ${value}${flag ? ` (${flag})` : ''}${range ? ` · ref ${range}` : ''}${t.imagingFindings ? ` · ${t.imagingFindings}` : ''}`,
    )
  }
  if (d.vaccination)
    out.push(`${d.vaccination.vaccineName}${d.vaccination.doseNumber ? `, dose ${d.vaccination.doseNumber}` : ''}`)
  if (d.details.followUp?.text) out.push(`Follow-up: ${d.details.followUp.text}`)
  return out
}

async function sharedDetails(actor: Actor, ids: string[]): Promise<RecordDetailDto[]> {
  const out: RecordDetailDto[] = []
  for (const id of ids) {
    try {
      out.push(await getRecordDetail(actor, id))
    } catch {
      /* no longer visible to the creator: left out */
    }
  }
  return out.sort((a, b) => (b.recordDate ?? '').localeCompare(a.recordDate ?? ''))
}

/** Public share page data; counts the view. Expired, revoked and unknown tokens look the same. */
export async function publicShare(token: string): Promise<PublicShareDto> {
  const live = await liveShare(token)
  if (!live) return { status: 'expired' }
  const { s, actor } = live
  const now = clock.now()
  await db()
    .update(shares)
    .set({ viewCount: sql`${shares.viewCount} + 1`, lastViewedAt: now })
    .where(eq(shares.id, s.id))
  const [member] = await db().select().from(members).where(eq(members.id, s.memberId))
  const [by] = await db().select({ name: members.displayName }).from(members).where(eq(members.userId, actor.userId))
  const details = await sharedDetails(actor, s.recordIds)
  const recs: PublicShareRecord[] = details.map((d) => ({
    id: d.id,
    type: d.type,
    title: d.title,
    recordDate: d.recordDate ?? '',
    facility: d.facility?.name ?? null,
    doctor: d.doctor ? [d.doctor.name, d.doctor.specialty].filter(Boolean).join(', ') : null,
    lines: recordLines(d),
    files: d.files.filter((f) => f.ready).map((f) => ({ id: f.id, mime: f.mime, pageCount: null })),
  }))
  return {
    status: 'active',
    memberName: member?.displayName ?? '',
    sharedBy: by?.name ?? null,
    expiresAt: s.expiresAt.toISOString(),
    summaryStatus: s.summaryStatus,
    summaryMd: s.summaryStatus === 'ready' ? s.summaryMd : null,
    records: recs,
  }
}

/** A file of a live share, as a short-lived signed URL (5 min, never longer than the share). */
export async function publicShareFileUrl(
  token: string,
  fileId: string,
  variant: 'preview' | 'original',
): Promise<string> {
  const live = await liveShare(token)
  if (!live) throw notFound()
  const [f] = await db()
    .select({ f: recordFiles })
    .from(recordFiles)
    .innerJoin(records, eq(records.id, recordFiles.recordId))
    .where(
      and(eq(recordFiles.id, fileId), inArray(records.id, live.s.recordIds), visibleRecordsWhere(live.actor)) as SQL,
    )
  const key = variant === 'original' ? f?.f.originalKey : f?.f.previewKey
  if (!key) throw notFound()
  const left = Math.floor((live.s.expiresAt.getTime() - clock.now().getTime()) / 1000)
  const pdf = key.endsWith('.pdf')
  return presignGet(key, {
    expiresIn: Math.max(1, Math.min(300, left)),
    contentType: pdf ? 'application/pdf' : 'image/jpeg',
  })
}

/** Facts for the doctor summary (05 §7): profile, current medicines, the shared records of the last 12 months. */
export async function summaryInput(actor: Actor, s: ShareRow): Promise<SummaryInput> {
  const [m] = await db().select().from(members).where(eq(members.id, s.memberId))
  if (!m) throw notFound()
  const today = toLocalDate(clock.now())
  const since = addMonths(today, -12)
  const age = m.dob
    ? ageInYears(m.dob, today)
    : m.approxBirthYear
      ? Number(today.slice(0, 4)) - m.approxBirthYear
      : null
  const meds = await memberMedicines(actor, m.id)
  const details = (await sharedDetails(actor, s.recordIds)).filter((d) => (d.recordDate ?? '') >= since)
  return {
    patient: { name: m.displayName, age, sex: m.sex, bloodGroup: m.bloodGroup },
    allergies: m.allergies.map((a) =>
      [a.name, a.reaction, a.severity !== 'mild' ? a.severity : null].filter(Boolean).join(' — '),
    ),
    conditions: m.conditions.map((c) => (c.sinceYear ? `${c.name} (since ${c.sinceYear})` : c.name)),
    medicines: meds.current.map((x) => ({
      name: x.name,
      strength: x.strength,
      pattern: x.dosePattern,
      since: x.startDate,
    })),
    abnormalLabs: details.flatMap((d) =>
      d.tests
        .filter((t) => t.flag === 'high' || t.flag === 'low' || t.flag === 'abnormal')
        .map((t) => ({
          date: d.recordDate ?? '',
          test: t.testName?.en ?? t.rawName,
          value: t.valueNum !== null ? `${t.valueNum}${t.unitRaw ? ` ${t.unitRaw}` : ''}` : (t.valueText ?? ''),
          range: t.refText ?? (t.refLow !== null || t.refHigh !== null ? `${t.refLow ?? ''}–${t.refHigh ?? ''}` : null),
          flag: t.flag,
        })),
    ),
    visits: details
      .filter((d) => d.type === 'prescription')
      .map((d) => ({
        date: d.recordDate ?? '',
        doctor: d.doctor?.name ?? null,
        specialty: d.doctor?.specialty ?? null,
        diagnosis: d.details.diagnoses.join(', ') || null,
      })),
  }
}

/** `share_summary` job: two tries, then "failed" with the AI question refunded. */
export async function runShareSummary(shareId: string): Promise<void> {
  const [s] = await db().select().from(shares).where(eq(shares.id, shareId))
  if (!s || s.summaryStatus !== 'pending' || !s.createdByUserId) return
  const actor = await loadActor(s.createdByUserId)
  for (let attempt = 1; actor && attempt <= 2; attempt++) {
    try {
      const { markdown, usage } = await getSummarizer().doctorSummary(await summaryInput(actor, s))
      await logAiUsage(usage, 'share_summary', { familyId: s.familyId, userId: s.createdByUserId })
      await db().update(shares).set({ summaryMd: markdown, summaryStatus: 'ready' }).where(eq(shares.id, s.id))
      return
    } catch (err) {
      logger().warn('share summary failed', { shareId, attempt, err: err instanceof Error ? err.message : 'error' })
    }
  }
  await db().update(shares).set({ summaryStatus: 'failed' }).where(eq(shares.id, s.id))
  await refundQuota(s.familyId, 'ai_questions')
}
