import { paymentRequests, planNotices } from '@jotno/db/schema/billing'
import { appSettings, plans } from '@jotno/db/schema/core'
import { families, members, users } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { formatDate } from '@jotno/shared/format'
import type { PaymentRequestInput } from '@jotno/shared/schemas/billing'
import type { PaymentDto, PlanOverviewDto } from '@jotno/shared/types/billing'
import { and, asc, desc, eq, inArray, isNotNull, lte, ne } from 'drizzle-orm'
import { type Actor, isFamilyAdmin } from '../authz/actor'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { notify } from './notify'
import { familyPlan } from './plans'
import { familyUsage } from './usage'

type PaymentRow = typeof paymentRequests.$inferSelect

export async function setting<T>(key: string, fallback: T): Promise<T> {
  const [row] = await db().select().from(appSettings).where(eq(appSettings.key, key))
  return (row?.value as T | undefined) ?? fallback
}

export const toPaymentDto = (p: PaymentRow): PaymentDto => ({
  id: p.id,
  planCode: p.planCode,
  period: p.period,
  amountBdt: Number(p.amountBdt),
  trxId: p.trxId,
  senderPhone: p.senderPhone,
  status: p.status,
  adminNote: p.adminNote,
  createdAt: p.createdAt.toISOString(),
  reviewedAt: p.reviewedAt?.toISOString() ?? null,
  activeUntil: p.activeUntil?.toISOString() ?? null,
})

const DAY = 86_400_000

/** Settings → Plan: plan, expiry, usage, offers, bKash number, pending request, history. */
export async function planOverview(actor: Actor): Promise<PlanOverviewDto> {
  const [plan, fam, usage, offers, pays, bkash, grace] = await Promise.all([
    familyPlan(actor.familyId),
    db().select().from(families).where(eq(families.id, actor.familyId)),
    familyUsage(actor),
    db()
      .select()
      .from(plans)
      .where(and(eq(plans.active, true), ne(plans.code, 'free')))
      .orderBy(asc(plans.code)),
    db()
      .select()
      .from(paymentRequests)
      .where(eq(paymentRequests.familyId, actor.familyId))
      .orderBy(desc(paymentRequests.createdAt)),
    setting('bkash_number', ''),
    setting('grace_days', 3),
  ])
  const exp = fam[0]?.planExpiresAt ?? null
  const now = clock.now()
  return {
    plan: { code: plan.code, nameEn: plan.nameEn, nameBn: plan.nameBn, limits: plan.limits },
    expiresAt: exp?.toISOString() ?? null,
    inGrace: Boolean(exp && exp <= now),
    graceDays: grace,
    usage,
    offers: offers.map((o) => ({
      code: o.code,
      nameEn: o.nameEn,
      nameBn: o.nameBn,
      limits: o.limits,
      priceMonth: Number(o.priceMonthBdt),
      priceYear: Number(o.priceYearBdt),
    })),
    bkashNumber: bkash,
    pending: pays.find((p) => p.status === 'pending')
      ? toPaymentDto(pays.find((p) => p.status === 'pending') as PaymentRow)
      : null,
    history: pays.map(toPaymentDto),
    canPay: isFamilyAdmin(actor),
  }
}

/** Owner/admin submits a bKash payment (01 §12.2): one pending at a time; TrxIDs are unique. */
export async function submitPayment(actor: Actor, input: PaymentRequestInput & { trxId: string; senderPhone: string }) {
  if (!isFamilyAdmin(actor)) throw new AppError(403, 'FORBIDDEN', 'Only the owner or an admin can pay')
  const [plan] = await db().select().from(plans).where(eq(plans.code, input.planCode))
  if (!plan || !plan.active || plan.code === 'free')
    throw new AppError(400, 'VALIDATION_FAILED', 'Unknown plan', { field: 'planCode' })
  const [pending] = await db()
    .select({ id: paymentRequests.id })
    .from(paymentRequests)
    .where(and(eq(paymentRequests.familyId, actor.familyId), eq(paymentRequests.status, 'pending')))
  if (pending) throw new AppError(409, 'CONFLICT', 'A payment is already waiting for approval')
  const [dup] = await db()
    .select({ id: paymentRequests.id })
    .from(paymentRequests)
    .where(eq(paymentRequests.trxId, input.trxId))
  if (dup) throw new AppError(409, 'TRXID_DUPLICATE', 'This TrxID was already used', { field: 'trxId' })
  try {
    const [row] = await db()
      .insert(paymentRequests)
      .values({
        familyId: actor.familyId,
        submittedByUserId: actor.userId,
        planCode: plan.code,
        period: input.period,
        amountBdt: String(input.amountBdt),
        trxId: input.trxId,
        senderPhone: input.senderPhone,
        createdAt: clock.now(),
      })
      .returning()
    return toPaymentDto(row as PaymentRow)
  } catch (e) {
    // two submissions racing on the same TrxID
    if (String((e as { code?: string }).code) === '23505')
      throw new AppError(409, 'TRXID_DUPLICATE', 'This TrxID was already used', { field: 'trxId' })
    throw e
  }
}

/** Owner and admins of a family (who get plan & billing notices). */
async function familyAdmins(familyId: string) {
  return db()
    .select({ userId: users.id, locale: users.locale, prefs: users.notificationPrefs })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(and(eq(members.familyId, familyId), inArray(members.role, ['owner', 'admin'])))
}

async function tellAdmins(familyId: string, copy: (locale: 'bn' | 'en') => { title: string; body: string }) {
  for (const a of await familyAdmins(familyId)) {
    if ((a.prefs as Record<string, boolean> | null)?.plan === false) continue
    const c = copy(a.locale)
    await notify(a.userId, { ...c, url: '/app/settings/plan', tag: `plan-${familyId}` })
  }
}

const planName = async (code: string) => {
  const [p] = await db().select().from(plans).where(eq(plans.code, code))
  return { bn: p?.nameBn ?? code, en: p?.nameEn ?? code }
}

/** Platform admin approves: active until max(now, current expiry) + period; push to the family's admins. */
export async function approvePayment(adminUserId: string, id: string): Promise<PaymentDto> {
  return db().transaction(async (tx) => {
    const [p] = await tx.select().from(paymentRequests).where(eq(paymentRequests.id, id)).for('update')
    if (!p) throw notFound()
    if (p.status !== 'pending') throw new AppError(409, 'CONFLICT', 'Already reviewed')
    const [fam] = await tx.select().from(families).where(eq(families.id, p.familyId))
    if (!fam) throw notFound()
    const now = clock.now()
    const base = fam.planCode === p.planCode && fam.planExpiresAt && fam.planExpiresAt > now ? fam.planExpiresAt : now
    const until = new Date(base)
    until.setUTCMonth(until.getUTCMonth() + (p.period === 'year' ? 12 : 1))
    await tx
      .update(families)
      .set({ planCode: p.planCode, planExpiresAt: until, updatedAt: now })
      .where(eq(families.id, p.familyId))
    const [row] = await tx
      .update(paymentRequests)
      .set({ status: 'approved', reviewedBy: adminUserId, reviewedAt: now, activeUntil: until })
      .where(eq(paymentRequests.id, id))
      .returning()
    const name = await planName(p.planCode)
    await tellAdmins(p.familyId, (l) =>
      l === 'bn'
        ? { title: `${name.bn} চালু হয়েছে`, body: `${formatDate(until, 'bn')} পর্যন্ত চালু থাকবে।` }
        : { title: `${name.en} is active`, body: `Active until ${formatDate(until, 'en')}.` },
    )
    return toPaymentDto(row as PaymentRow)
  })
}

export async function rejectPayment(adminUserId: string, id: string, reason: string): Promise<PaymentDto> {
  const [p] = await db().select().from(paymentRequests).where(eq(paymentRequests.id, id))
  if (!p) throw notFound()
  if (p.status !== 'pending') throw new AppError(409, 'CONFLICT', 'Already reviewed')
  const [row] = await db()
    .update(paymentRequests)
    .set({ status: 'rejected', adminNote: reason, reviewedBy: adminUserId, reviewedAt: clock.now() })
    .where(eq(paymentRequests.id, id))
    .returning()
  await tellAdmins(p.familyId, (l) =>
    l === 'bn' ? { title: 'পেমেন্ট গ্রহণ করা যায়নি', body: reason } : { title: 'Payment not accepted', body: reason },
  )
  return toPaymentDto(row as PaymentRow)
}

/**
 * Daily plan check (01 §12.2): notices 7 days and 1 day before expiry; after the grace days the family
 * drops to Free. Nothing is deleted — over-limit families just can't add more.
 */
export async function planExpiryTick(now = clock.now()): Promise<void> {
  const grace = await setting('grace_days', 3)
  const rows = await db()
    .select({ id: families.id, planCode: families.planCode, exp: families.planExpiresAt })
    .from(families)
    .where(
      and(
        ne(families.planCode, 'free'),
        isNotNull(families.planExpiresAt),
        lte(families.planExpiresAt, new Date(now.getTime() + 7 * DAY)),
      ),
    )
  for (const f of rows) {
    const exp = f.exp as Date
    const once = async (kind: string) =>
      (
        await db()
          .insert(planNotices)
          .values({ familyId: f.id, expiresAt: exp, kind })
          .onConflictDoNothing()
          .returning()
      ).length > 0
    const name = await planName(f.planCode)
    if (now.getTime() >= exp.getTime() + grace * DAY) {
      await db()
        .update(families)
        .set({ planCode: 'free', planExpiresAt: null, updatedAt: now })
        .where(eq(families.id, f.id))
      if (await once('downgraded'))
        await tellAdmins(f.id, (l) =>
          l === 'bn'
            ? { title: `${name.bn}-এর মেয়াদ শেষ`, body: 'পরিবার এখন ফ্রি প্ল্যানে। কোনো তথ্য মোছা হয়নি।' }
            : { title: `${name.en} has ended`, body: 'Your family is on Free now. Nothing was deleted.' },
        )
      continue
    }
    const left = exp.getTime() - now.getTime()
    const kind = left <= DAY && left > 0 ? '1d' : left > DAY ? '7d' : null
    if (kind && (await once(kind)))
      await tellAdmins(f.id, (l) =>
        l === 'bn'
          ? {
              title: kind === '1d' ? `${name.bn} কাল শেষ হচ্ছে` : `${name.bn} ৭ দিনের মধ্যে শেষ হচ্ছে`,
              body: `${formatDate(exp, 'bn')} পর্যন্ত। চালু রাখতে প্ল্যান থেকে আবার পেমেন্ট করুন।`,
            }
          : {
              title: kind === '1d' ? `${name.en} ends tomorrow` : `${name.en} ends in 7 days`,
              body: `Active until ${formatDate(exp, 'en')}. Pay again from Plan to keep it.`,
            },
      )
  }
}
