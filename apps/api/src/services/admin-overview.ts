import { aiModelPrices, aiUsageLog, usageCounters } from '@jotno/db/schema/ai'
import { paymentRequests } from '@jotno/db/schema/billing'
import { jobs, plans } from '@jotno/db/schema/core'
import { families, members, sessions, users } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { monthPeriod } from '@jotno/shared/dates'
import type {
  AdminAiUsageRow,
  AdminDashboardDto,
  AdminFamilyDetail,
  AdminFamilyRow,
  AdminJob,
  AdminModelPrice,
  AdminPaymentRow,
} from '@jotno/shared/types/admin'
import { and, asc, count, desc, eq, gte, ilike, inArray, isNull, or, sql } from 'drizzle-orm'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { toPaymentDto } from './billing'

/**
 * Platform admin — overview side (01 §14). Reads only family-level and account-level tables:
 * never records, files, lab results, medicines, chats or shares (enforced by a static test).
 */

const monthStart = (now: Date) => new Date(`${monthPeriod(now)}-01T00:00:00+06:00`)

export async function dashboard(): Promise<AdminDashboardDto> {
  const now = clock.now()
  const period = monthPeriod(now)
  const since = (days: number) => new Date(now.getTime() - days * 86_400_000)
  const activeSince = async (days: number) =>
    (
      await db()
        .select({ n: sql<number>`count(distinct ${sessions.userId})::int` })
        .from(sessions)
        .where(and(gte(sessions.lastSeenAt, since(days)), isNull(sessions.revokedAt)))
    )[0]?.n ?? 0
  const [[fams], [us], [counters], cost, [jq], [jf], [pend], a7, a30] = await Promise.all([
    db()
      .select({ n: count(), bytes: sql<number>`coalesce(sum(${families.storageBytes}), 0)::bigint` })
      .from(families),
    db().select({ n: count() }).from(users),
    db()
      .select({
        up: sql<number>`coalesce(sum(${usageCounters.aiUploads}), 0)::int`,
        q: sql<number>`coalesce(sum(${usageCounters.aiQuestions}), 0)::int`,
      })
      .from(usageCounters)
      .where(eq(usageCounters.period, period)),
    db()
      .select({
        provider: aiUsageLog.provider,
        model: aiUsageLog.model,
        cost: sql<number>`coalesce(sum(${aiUsageLog.estCostUsd}), 0)::float`,
        calls: sql<number>`count(*)::int`,
      })
      .from(aiUsageLog)
      .where(gte(aiUsageLog.createdAt, monthStart(now)))
      .groupBy(aiUsageLog.provider, aiUsageLog.model),
    db().select({ n: count() }).from(jobs).where(eq(jobs.status, 'queued')),
    db().select({ n: count() }).from(jobs).where(eq(jobs.status, 'failed')),
    db().select({ n: count() }).from(paymentRequests).where(eq(paymentRequests.status, 'pending')),
    activeSince(7),
    activeSince(30),
  ])
  return {
    families: fams?.n ?? 0,
    users: us?.n ?? 0,
    active7d: a7,
    active30d: a30,
    uploadsThisMonth: counters?.up ?? 0,
    questionsThisMonth: counters?.q ?? 0,
    aiCostThisMonth: cost.map((c) => ({ provider: c.provider, model: c.model, costUsd: c.cost, calls: c.calls })),
    storageBytes: Number(fams?.bytes ?? 0),
    jobs: { queued: jq?.n ?? 0, failed: jf?.n ?? 0 },
    pendingPayments: pend?.n ?? 0,
  }
}

const memberCounts = db()
  .select({ familyId: members.familyId, n: sql<number>`count(*)::int`.as('n') })
  .from(members)
  .groupBy(members.familyId)
  .as('mc')

function familyRows(where?: ReturnType<typeof or>) {
  return db()
    .select({
      f: families,
      ownerName: users.name,
      ownerPhone: users.phone,
      n: memberCounts.n,
    })
    .from(families)
    .leftJoin(users, eq(users.id, families.ownerUserId))
    .leftJoin(memberCounts, eq(memberCounts.familyId, families.id))
    .where(where)
}

const toRow = (r: Awaited<ReturnType<typeof familyRows>>[number]): AdminFamilyRow => ({
  id: r.f.id,
  name: r.f.name,
  ownerName: r.ownerName,
  ownerPhone: r.ownerPhone,
  planCode: r.f.planCode,
  planExpiresAt: r.f.planExpiresAt?.toISOString() ?? null,
  members: r.n ?? 0,
  storageBytes: r.f.storageBytes,
  createdAt: r.f.createdAt.toISOString(),
  disabled: r.f.disabledAt !== null,
})

/** Search by family name, member name or phone (local or +880). */
export async function searchFamilies(q: string): Promise<AdminFamilyRow[]> {
  const term = q.trim()
  if (!term) return (await familyRows().orderBy(desc(families.createdAt)).limit(50)).map(toRow)
  const digits = term.replace(/\D/g, '').replace(/^0/, '')
  const like = `%${term}%`
  const hits = await db()
    .select({ id: members.familyId })
    .from(members)
    .leftJoin(users, eq(users.id, members.userId))
    .where(or(ilike(members.displayName, like), digits.length >= 4 ? ilike(users.phone, `%${digits}%`) : undefined))
  const ids = [...new Set(hits.map((h) => h.id))]
  const rows = await familyRows(or(ilike(families.name, like), ids.length ? inArray(families.id, ids) : undefined))
    .orderBy(desc(families.createdAt))
    .limit(50)
  return rows.map(toRow)
}

export async function familyDetail(id: string): Promise<AdminFamilyDetail> {
  const [row] = await familyRows(or(eq(families.id, id)))
  if (!row) throw notFound()
  const period = monthPeriod(clock.now())
  const [[u], ms, pays] = await Promise.all([
    db()
      .select()
      .from(usageCounters)
      .where(and(eq(usageCounters.familyId, id), eq(usageCounters.period, period))),
    db()
      .select({
        id: members.id,
        name: members.displayName,
        role: members.role,
        userId: members.userId,
        phone: users.phone,
      })
      .from(members)
      .leftJoin(users, eq(users.id, members.userId))
      .where(eq(members.familyId, id))
      .orderBy(asc(members.createdAt)),
    db()
      .select()
      .from(paymentRequests)
      .where(eq(paymentRequests.familyId, id))
      .orderBy(desc(paymentRequests.createdAt)),
  ])
  return {
    ...toRow(row),
    usage: { period, aiUploads: u?.aiUploads ?? 0, aiQuestions: u?.aiQuestions ?? 0 },
    memberList: ms,
    payments: pays.map(toPaymentDto),
  }
}

/** Change plan and/or expiry by hand. */
export async function setFamilyPlan(id: string, planCode: string, expiresAt: string | null): Promise<void> {
  const [p] = await db().select({ code: plans.code }).from(plans).where(eq(plans.code, planCode))
  if (!p) throw new AppError(400, 'VALIDATION_FAILED', 'Unknown plan', { field: 'planCode' })
  const r = await db()
    .update(families)
    .set({
      planCode,
      planExpiresAt: planCode === 'free' ? null : expiresAt ? new Date(expiresAt) : null,
      updatedAt: clock.now(),
    })
    .where(eq(families.id, id))
    .returning({ id: families.id })
  if (!r.length) throw notFound()
}

/** Disable blocks every login of the family with a message; enable lifts it. */
export async function setFamilyDisabled(id: string, disabled: boolean): Promise<void> {
  const r = await db()
    .update(families)
    .set({ disabledAt: disabled ? clock.now() : null, updatedAt: clock.now() })
    .where(eq(families.id, id))
    .returning({ id: families.id })
  if (!r.length) throw notFound()
  if (disabled) {
    const us = await db().select({ id: members.userId }).from(members).where(eq(members.familyId, id))
    const ids = us.map((u) => u.id).filter((x): x is string => Boolean(x))
    if (ids.length) await db().update(sessions).set({ revokedAt: clock.now() }).where(inArray(sessions.userId, ids))
  }
}

/** A user of some family, for the admin password reset. */
export async function userOfFamily(familyId: string, userId: string): Promise<void> {
  const [m] = await db()
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.familyId, familyId), eq(members.userId, userId)))
  if (!m) throw notFound()
}

export async function paymentQueue(): Promise<AdminPaymentRow[]> {
  const rows = await db()
    .select({ p: paymentRequests, familyName: families.name })
    .from(paymentRequests)
    .innerJoin(families, eq(families.id, paymentRequests.familyId))
    .orderBy(sql`case when ${paymentRequests.status} = 'pending' then 0 else 1 end`, desc(paymentRequests.createdAt))
    .limit(200)
  return rows.map((r) => ({ ...toPaymentDto(r.p), familyId: r.p.familyId, familyName: r.familyName }))
}

/** This month per family: AI counters, tokens and estimated cost. */
export async function aiUsageByFamily(): Promise<AdminAiUsageRow[]> {
  const now = clock.now()
  const period = monthPeriod(now)
  const [counters, logs] = await Promise.all([
    db()
      .select({
        familyId: usageCounters.familyId,
        name: families.name,
        up: usageCounters.aiUploads,
        q: usageCounters.aiQuestions,
      })
      .from(usageCounters)
      .innerJoin(families, eq(families.id, usageCounters.familyId))
      .where(eq(usageCounters.period, period)),
    db()
      .select({
        familyId: aiUsageLog.familyId,
        inT: sql<number>`coalesce(sum(${aiUsageLog.inputTokens}), 0)::int`,
        outT: sql<number>`coalesce(sum(${aiUsageLog.outputTokens}), 0)::int`,
        cost: sql<number>`coalesce(sum(${aiUsageLog.estCostUsd}), 0)::float`,
      })
      .from(aiUsageLog)
      .where(gte(aiUsageLog.createdAt, monthStart(now)))
      .groupBy(aiUsageLog.familyId),
  ])
  const byFam = new Map(logs.map((l) => [l.familyId, l]))
  return counters
    .map((c) => {
      const l = byFam.get(c.familyId)
      return {
        familyId: c.familyId,
        familyName: c.name,
        aiUploads: c.up,
        aiQuestions: c.q,
        inputTokens: l?.inT ?? 0,
        outputTokens: l?.outT ?? 0,
        costUsd: l?.cost ?? 0,
      }
    })
    .sort((a, b) => b.costUsd - a.costUsd || b.aiQuestions - a.aiQuestions)
}

export async function modelPrices(): Promise<AdminModelPrice[]> {
  const rows = await db().select().from(aiModelPrices).orderBy(asc(aiModelPrices.model))
  return rows.map((r) => ({
    model: r.model,
    inputPerMtokUsd: Number(r.inputPerMtokUsd),
    outputPerMtokUsd: Number(r.outputPerMtokUsd),
  }))
}

export async function setModelPrice(p: AdminModelPrice): Promise<void> {
  const values = {
    model: p.model,
    inputPerMtokUsd: String(p.inputPerMtokUsd),
    outputPerMtokUsd: String(p.outputPerMtokUsd),
    updatedAt: clock.now(),
  }
  await db().insert(aiModelPrices).values(values).onConflictDoUpdate({ target: aiModelPrices.model, set: values })
}

export async function failedJobs(): Promise<AdminJob[]> {
  const rows = await db().select().from(jobs).where(eq(jobs.status, 'failed')).orderBy(desc(jobs.createdAt)).limit(100)
  return rows.map((j) => ({
    id: j.id,
    type: j.type,
    attempts: j.attempts,
    lastError: j.lastError,
    createdAt: j.createdAt.toISOString(),
    finishedAt: j.finishedAt?.toISOString() ?? null,
  }))
}
