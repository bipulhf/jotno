import { aiUsageLog, usageCounters } from '@jotno/db/schema/ai'
import { paymentRequests } from '@jotno/db/schema/billing'
import { jobs, plans } from '@jotno/db/schema/core'
import { families, members, sessions, users } from '@jotno/db/schema/identity'
import { pushSubscriptions } from '@jotno/db/schema/notifications'
import { clock } from '@jotno/shared/clock'
import { addDays, addMonths, monthPeriod, toLocalDate, zonedDateTime } from '@jotno/shared/dates'
import type { AdminAnalyticsDto, AdminDashboardTrends, AdminRecencyBucket } from '@jotno/shared/types/admin'
import { and, asc, count, desc, eq, gt, gte, isNotNull, isNull, lte, ne, or, type SQL, sql } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'
import { db } from '../db'
import { isoOf } from './admin-users'

/**
 * Platform analytics for the admin panel. Every number is an aggregate over accounts, families, member
 * counts, sessions, plans, payments, usage counters, the AI cost log (tokens and money, never content),
 * push subscriptions and jobs. Nothing here touches records, files, lab results, medicines or chats.
 */

const DAY = 86_400_000

/** A Date as an SQL timestamptz literal parameter (for comparisons against expressions, not columns). */
const tsParam = (d: Date) => sql`${d.toISOString()}::timestamptz`

/** Calendar day / month of a timestamp column in Dhaka (the app's display timezone). */
const dhakaDay = (col: PgColumn | SQL) => sql<string>`to_char(${col} at time zone 'Asia/Dhaka', 'YYYY-MM-DD')`
const dhakaMonth = (col: PgColumn | SQL) => sql<string>`to_char(${col} at time zone 'Asia/Dhaka', 'YYYY-MM')`

/** The last `days` Dhaka dates, oldest first, and the instant the first one starts. */
export function dayRange(now: Date, days: number): { keys: string[]; start: Date } {
  const today = toLocalDate(now)
  const keys = Array.from({ length: days }, (_, i) => addDays(today, i - days + 1))
  return { keys, start: zonedDateTime(keys[0] as string, '00:00') }
}

/** The last `months` Dhaka months (`YYYY-MM`), oldest first, and the instant the first one starts. */
export function monthRange(now: Date, months: number): { keys: string[]; start: Date } {
  const first = `${monthPeriod(now)}-01`
  const keys = Array.from({ length: months }, (_, i) => addMonths(first, i - months + 1).slice(0, 7))
  return { keys, start: zonedDateTime(`${keys[0]}-01`, '00:00') }
}

async function countBy(col: PgColumn, bucket: typeof dhakaDay, start: Date, table: typeof users | typeof families) {
  const rows = await db()
    .select({ k: bucket(col), n: sql<number>`count(*)::int` })
    .from(table)
    .where(gte(col, start))
    .groupBy(sql`1`)
  return new Map(rows.map((r) => [r.k, r.n]))
}

export async function signupsDaily(now: Date, days: number) {
  const { keys, start } = dayRange(now, days)
  const [u, f] = await Promise.all([
    countBy(users.createdAt, dhakaDay, start, users),
    countBy(families.createdAt, dhakaDay, start, families),
  ])
  return keys.map((date) => ({ date, users: u.get(date) ?? 0, families: f.get(date) ?? 0 }))
}

export async function signupsMonthly(now: Date, months: number) {
  const { keys, start } = monthRange(now, months)
  const [u, f] = await Promise.all([
    countBy(users.createdAt, dhakaMonth, start, users),
    countBy(families.createdAt, dhakaMonth, start, families),
  ])
  return keys.map((month) => ({ month, users: u.get(month) ?? 0, families: f.get(month) ?? 0 }))
}

/** Approved payments by the Dhaka month they were approved in. */
export async function revenueMonthly(now: Date, months: number) {
  const { keys, start } = monthRange(now, months)
  const at = sql`coalesce(${paymentRequests.reviewedAt}, ${paymentRequests.createdAt})`
  const rows = await db()
    .select({
      k: dhakaMonth(at),
      amount: sql<number>`coalesce(sum(${paymentRequests.amountBdt}), 0)::float`,
      n: sql<number>`count(*)::int`,
      fams: sql<number>`count(distinct ${paymentRequests.familyId})::int`,
    })
    .from(paymentRequests)
    .where(and(eq(paymentRequests.status, 'approved'), sql`${at} >= ${tsParam(start)}`))
    .groupBy(sql`1`)
  const byMonth = new Map(rows.map((r) => [r.k, { amountBdt: r.amount, payments: r.n, families: r.fams }]))
  return keys.map((month) => ({ month, ...(byMonth.get(month) ?? { amountBdt: 0, payments: 0, families: 0 }) }))
}

/** AI reads and questions (quota counters) with calls and estimated cost (cost log) per month. */
export async function aiMonthly(now: Date, months: number) {
  const { keys, start } = monthRange(now, months)
  const [counters, costs] = await Promise.all([
    db()
      .select({
        k: usageCounters.period,
        up: sql<number>`coalesce(sum(${usageCounters.aiUploads}), 0)::int`,
        q: sql<number>`coalesce(sum(${usageCounters.aiQuestions}), 0)::int`,
      })
      .from(usageCounters)
      .where(gte(usageCounters.period, keys[0] as string))
      .groupBy(usageCounters.period),
    db()
      .select({
        k: dhakaMonth(aiUsageLog.createdAt),
        cost: sql<number>`coalesce(sum(${aiUsageLog.estCostUsd}), 0)::float`,
        calls: sql<number>`count(*)::int`,
      })
      .from(aiUsageLog)
      .where(gte(aiUsageLog.createdAt, start))
      .groupBy(sql`1`),
  ])
  const c = new Map(counters.map((r) => [r.k, r]))
  const l = new Map(costs.map((r) => [r.k, r]))
  return keys.map((month) => ({
    month,
    uploads: c.get(month)?.up ?? 0,
    questions: c.get(month)?.q ?? 0,
    costUsd: l.get(month)?.cost ?? 0,
    calls: l.get(month)?.calls ?? 0,
  }))
}

/** Distinct users with any session seen since `since` (a later logout doesn't undo the visit). */
export async function activeUsersSince(since: Date): Promise<number> {
  const [r] = await db()
    .select({ n: sql<number>`count(distinct ${sessions.userId})::int` })
    .from(sessions)
    .where(gte(sessions.lastSeenAt, since))
  return r?.n ?? 0
}

/** Families on a paid plan that hasn't ended. */
export async function payingFamilies(now: Date): Promise<number> {
  const [r] = await db()
    .select({ n: count() })
    .from(families)
    .where(and(ne(families.planCode, 'free'), or(isNull(families.planExpiresAt), gt(families.planExpiresAt, now))))
  return r?.n ?? 0
}

export async function dashboardTrends(now: Date): Promise<AdminDashboardTrends> {
  const [signups, ai, revenue, paying] = await Promise.all([
    signupsDaily(now, 14),
    aiMonthly(now, 6),
    revenueMonthly(now, 6),
    payingFamilies(now),
  ])
  return {
    signupsDaily: signups.map((d) => d.users),
    questionsMonthly: ai.map((m) => m.questions),
    revenueMonthly: revenue.map((m) => m.amountBdt),
    payingFamilies: paying,
  }
}

const RECENCY: { bucket: AdminRecencyBucket; maxDays: number }[] = [
  { bucket: 'today', maxDays: 1 },
  { bucket: 'week', maxDays: 7 },
  { bucket: 'month', maxDays: 30 },
  { bucket: 'quarter', maxDays: 90 },
  { bucket: 'older', maxDays: Number.POSITIVE_INFINITY },
]

async function recency(now: Date): Promise<AdminAnalyticsDto['active']['recency']> {
  const ls = db()
    .select({ userId: sessions.userId, at: sql<string>`max(${sessions.lastSeenAt})`.as('at') })
    .from(sessions)
    .groupBy(sessions.userId)
    .as('ls')
  const rows = await db()
    .select({ at: isoOf(sql`${ls.at}`) })
    .from(users)
    .leftJoin(ls, eq(ls.userId, users.id))
  const out = new Map<AdminRecencyBucket, number>([...RECENCY.map((r) => [r.bucket, 0] as const), ['never', 0]])
  for (const r of rows) {
    if (!r.at) {
      out.set('never', (out.get('never') ?? 0) + 1)
      continue
    }
    const age = (now.getTime() - Date.parse(r.at)) / DAY
    const b = RECENCY.find((x) => age < x.maxDays)?.bucket ?? 'older'
    out.set(b, (out.get(b) ?? 0) + 1)
  }
  return [...out.entries()].map(([bucket, n]) => ({ bucket, users: n }))
}

async function totals(): Promise<AdminAnalyticsDto['totals']> {
  const [[u], [f], [m]] = await Promise.all([
    db()
      .select({
        n: count(),
        admins: sql<number>`count(*) filter (where ${users.isPlatformAdmin})::int`,
        verified: count(users.emailVerifiedAt),
      })
      .from(users),
    db().select({ n: count() }).from(families),
    db()
      .select({ n: count(), profiles: sql<number>`count(*) filter (where ${members.userId} is null)::int` })
      .from(members),
  ])
  return {
    users: u?.n ?? 0,
    families: f?.n ?? 0,
    members: m?.n ?? 0,
    profileOnly: m?.profiles ?? 0,
    platformAdmins: u?.admins ?? 0,
    emailVerified: u?.verified ?? 0,
  }
}

async function planStats(now: Date): Promise<AdminAnalyticsDto['plans']> {
  const soon = new Date(now.getTime() + 30 * DAY)
  const [byPlan, paying, expiring] = await Promise.all([
    db()
      .select({
        planCode: plans.code,
        nameEn: plans.nameEn,
        nameBn: plans.nameBn,
        families: sql<number>`count(${families.id})::int`,
      })
      .from(plans)
      .leftJoin(families, eq(families.planCode, plans.code))
      .groupBy(plans.code, plans.nameEn, plans.nameBn)
      .orderBy(asc(plans.code)),
    payingFamilies(now),
    db()
      .select({ id: families.id, name: families.name, planCode: families.planCode, at: families.planExpiresAt })
      .from(families)
      .where(
        and(
          ne(families.planCode, 'free'),
          isNotNull(families.planExpiresAt),
          gt(families.planExpiresAt, now),
          lte(families.planExpiresAt, soon),
        ),
      )
      .orderBy(asc(families.planExpiresAt))
      .limit(50),
  ])
  return {
    byPlan,
    paying,
    expiring: expiring.map((e) => ({
      familyId: e.id,
      name: e.name,
      planCode: e.planCode,
      expiresAt: (e.at as Date).toISOString(),
    })),
  }
}

async function pendingPayments(): Promise<AdminAnalyticsDto['revenue']['pending']> {
  const [r] = await db()
    .select({ n: count(), amount: sql<number>`coalesce(sum(${paymentRequests.amountBdt}), 0)::float` })
    .from(paymentRequests)
    .where(eq(paymentRequests.status, 'pending'))
  return { count: r?.n ?? 0, amountBdt: r?.amount ?? 0 }
}

async function aiByPurpose(now: Date): Promise<AdminAnalyticsDto['ai']['byPurpose']> {
  const rows = await db()
    .select({
      purpose: aiUsageLog.purpose,
      calls: sql<number>`count(*)::int`,
      costUsd: sql<number>`coalesce(sum(${aiUsageLog.estCostUsd}), 0)::float`,
    })
    .from(aiUsageLog)
    .where(gte(aiUsageLog.createdAt, new Date(now.getTime() - 30 * DAY)))
    .groupBy(aiUsageLog.purpose)
  return rows.sort((a, b) => b.costUsd - a.costUsd || b.calls - a.calls)
}

async function storageStats(): Promise<AdminAnalyticsDto['storage']> {
  const [[t], top] = await Promise.all([
    db()
      .select({ bytes: sql<number>`coalesce(sum(${families.storageBytes}), 0)::float` })
      .from(families),
    db()
      .select({
        familyId: families.id,
        name: families.name,
        planCode: families.planCode,
        storageBytes: families.storageBytes,
      })
      .from(families)
      .where(gt(families.storageBytes, 0))
      .orderBy(desc(families.storageBytes))
      .limit(10),
  ])
  return { totalBytes: Number(t?.bytes ?? 0), top }
}

async function pushStats(): Promise<AdminAnalyticsDto['push']> {
  const [r] = await db()
    .select({
      users: sql<number>`count(distinct ${pushSubscriptions.userId})::int`,
      devices: count(),
      failing: sql<number>`count(*) filter (where ${pushSubscriptions.failureCount} > 0)::int`,
    })
    .from(pushSubscriptions)
  return { users: r?.users ?? 0, devices: r?.devices ?? 0, failing: r?.failing ?? 0 }
}

async function jobStats(now: Date): Promise<AdminAnalyticsDto['jobs']> {
  const dayAgo = new Date(now.getTime() - DAY)
  const [[s], byType] = await Promise.all([
    db()
      .select({
        queued: sql<number>`count(*) filter (where ${jobs.status} = 'queued')::int`,
        running: sql<number>`count(*) filter (where ${jobs.status} = 'running')::int`,
        failed: sql<number>`count(*) filter (where ${jobs.status} = 'failed')::int`,
        done24h: sql<number>`count(*) filter (where ${jobs.status} = 'done' and ${jobs.finishedAt} >= ${tsParam(dayAgo)})::int`,
        failed24h: sql<number>`count(*) filter (where ${jobs.status} = 'failed' and ${jobs.createdAt} >= ${tsParam(dayAgo)})::int`,
        oldest: isoOf(sql`min(${jobs.createdAt}) filter (where ${jobs.status} = 'queued')`),
      })
      .from(jobs),
    db()
      .select({
        type: jobs.type,
        queued: sql<number>`count(*) filter (where ${jobs.status} = 'queued')::int`,
        running: sql<number>`count(*) filter (where ${jobs.status} = 'running')::int`,
        failed: sql<number>`count(*) filter (where ${jobs.status} = 'failed')::int`,
        done: sql<number>`count(*) filter (where ${jobs.status} = 'done')::int`,
      })
      .from(jobs)
      .where(gte(jobs.createdAt, new Date(now.getTime() - 7 * DAY)))
      .groupBy(jobs.type)
      .orderBy(asc(jobs.type)),
  ])
  return {
    queued: s?.queued ?? 0,
    running: s?.running ?? 0,
    failed: s?.failed ?? 0,
    done24h: s?.done24h ?? 0,
    failed24h: s?.failed24h ?? 0,
    oldestQueuedAt: s?.oldest ?? null,
    byType,
  }
}

export async function analytics(range: { days: number; months: number }): Promise<AdminAnalyticsDto> {
  const now = clock.now()
  const [tot, daily, monthly, dau, wau, mau, rec, planS, revenue, pending, ai, purpose, storage, push, jobS] =
    await Promise.all([
      totals(),
      signupsDaily(now, range.days),
      signupsMonthly(now, range.months),
      activeUsersSince(new Date(now.getTime() - DAY)),
      activeUsersSince(new Date(now.getTime() - 7 * DAY)),
      activeUsersSince(new Date(now.getTime() - 30 * DAY)),
      recency(now),
      planStats(now),
      revenueMonthly(now, range.months),
      pendingPayments(),
      aiMonthly(now, range.months),
      aiByPurpose(now),
      storageStats(),
      pushStats(),
      jobStats(now),
    ])
  return {
    generatedAt: now.toISOString(),
    range,
    totals: tot,
    signups: { daily, monthly },
    active: { dau, wau, mau, recency: rec },
    plans: planS,
    revenue: { monthly: revenue, pending },
    ai: { monthly: ai, byPurpose: purpose },
    storage,
    push,
    jobs: jobS,
  }
}
