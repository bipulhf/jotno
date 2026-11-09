import { emailVerifications, families, members, passwordResets, users } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { e164ToLocal, maskPhone } from '@jotno/shared/phone'
import type { ChangePasswordInput, LoginInput, SignupInput } from '@jotno/shared/schemas/auth'
import { defaultFamilyName } from '@jotno/shared/schemas/family'
import { and, eq, gt, isNull } from 'drizzle-orm'
import type { z } from 'zod'
import { hashPassword, verifyPassword } from '../auth/password'
import { clearKey, countHits, LIMITS, lock, lockRemaining, recordHit, takeToken } from '../auth/rate-limit'
import { createSession, revokeOtherSessions } from '../auth/session'
import { randomToken, sha256 } from '../auth/tokens'
import { env } from '../config'
import { db } from '../db'
import { AppError } from '../http/errors'
import { logger } from '../logger'
import { mailCopy, sendMail } from './mailer'
import { securityEvent } from './security-events'

type ReqCtx = { ip: string; userAgent: string }
type Signup = z.output<typeof import('@jotno/shared/schemas/auth').SignupInput>
type Login = z.output<typeof import('@jotno/shared/schemas/auth').LoginInput>
type ChangePw = z.output<typeof import('@jotno/shared/schemas/auth').ChangePasswordInput>

export type { ChangePasswordInput, LoginInput, SignupInput }

const RESET_TTL_MS = 30 * 60_000
const VERIFY_TTL_MS = 48 * 3_600_000

export async function signup(input: Signup, ctx: ReqCtx): Promise<{ token: string; userId: string }> {
  const wait = takeToken(`signup:ip:${ctx.ip}`, LIMITS.signupPerIp.limit, LIMITS.signupPerIp.windowMs)
  if (wait) throw new AppError(429, 'RATE_LIMITED', 'Too many sign-ups', { retryAfterSec: wait })
  const existing = await db().select({ id: users.id }).from(users).where(eq(users.phone, input.phone))
  if (existing.length > 0) throw new AppError(409, 'PHONE_TAKEN', 'Phone already registered', { field: 'phone' })
  const passwordHash = await hashPassword(input.password)
  const now = clock.now()
  const email = input.email ? input.email : null
  const result = await db().transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({
        phone: input.phone,
        name: input.name,
        email,
        passwordHash,
        locale: input.locale,
        consentTermsAt: now,
        consentAiAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: users.id })
    if (!user) throw new Error('user insert failed')
    const [family] = await tx
      .insert(families)
      .values({
        name: defaultFamilyName(input.name, input.locale),
        ownerUserId: user.id,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: families.id })
    if (!family) throw new Error('family insert failed')
    await tx
      .insert(members)
      .values({
        familyId: family.id,
        userId: user.id,
        role: 'owner',
        displayName: input.name,
        relation: 'self',
        colorIndex: 0,
      })
    await securityEvent(user.id, 'signup', ctx, tx)
    const session = await createSession(user.id, { remember: true, ...ctx }, tx)
    return { userId: user.id, token: session.token }
  })
  if (email) await startEmailVerification(result.userId, email, input.locale).catch(() => {})
  logger().info('signup', { phone: input.phone })
  return result
}

export async function login(
  input: Login,
  ctx: ReqCtx,
): Promise<{ token: string; userId: string; mustChangePassword: boolean }> {
  const phoneKey = `login:phone:${input.phone}`
  const ipKey = `login:ip:${ctx.ip}`
  const locked = lockRemaining(phoneKey)
  if (locked) throw new AppError(429, 'LOCKED_OUT', 'Locked', { retryAfterSec: locked })
  if (countHits(ipKey, LIMITS.loginPerIp.windowMs) >= LIMITS.loginPerIp.limit) {
    throw new AppError(429, 'RATE_LIMITED', 'Too many attempts from this network', { retryAfterSec: 15 * 60 })
  }
  const [user] = await db().select().from(users).where(eq(users.phone, input.phone))
  const ok = user ? await verifyPassword(input.password, user.passwordHash) : await fakeVerify()
  if (!user || !ok) {
    recordHit(phoneKey)
    recordHit(ipKey)
    if (user) await securityEvent(user.id, 'login_failed', ctx)
    if (countHits(phoneKey, LIMITS.loginPerPhone.windowMs) >= LIMITS.loginPerPhone.limit) {
      lock(phoneKey, LIMITS.loginPerPhone.lockMs)
      throw new AppError(429, 'LOCKED_OUT', 'Locked', { retryAfterSec: Math.ceil(LIMITS.loginPerPhone.lockMs / 1000) })
    }
    logger().info('login failed', { phone: maskPhone(input.phone) })
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Wrong phone or password')
  }
  if (user.disabledAt) throw new AppError(403, 'FAMILY_DISABLED', 'Account disabled')
  const [fam] = await db()
    .select({ disabledAt: families.disabledAt })
    .from(members)
    .innerJoin(families, eq(families.id, members.familyId))
    .where(eq(members.userId, user.id))
  if (fam?.disabledAt) throw new AppError(403, 'FAMILY_DISABLED', 'Family disabled')
  clearKey(phoneKey)
  const session = await createSession(user.id, { remember: input.remember, ...ctx })
  await securityEvent(user.id, 'login_success', ctx)
  return { token: session.token, userId: user.id, mustChangePassword: user.mustChangePassword }
}

/** Equalise timing for unknown phones (don't reveal which numbers exist). */
async function fakeVerify(): Promise<false> {
  await Bun.password
    .verify('x', '$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRzb21lc2FsdA$Pz0eXzF3cRsy5ZeGKrjeAQ')
    .catch(() => false)
  return false
}

export async function changePassword(
  userId: string,
  sessionId: string | undefined,
  input: ChangePw,
  ctx: ReqCtx,
): Promise<void> {
  const [user] = await db().select().from(users).where(eq(users.id, userId))
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Login required')
  if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
    throw new AppError(400, 'WRONG_PASSWORD', 'Current password wrong', { field: 'currentPassword' })
  }
  assertNotPhone(input.newPassword, user.phone, 'newPassword')
  const passwordHash = await hashPassword(input.newPassword)
  await db().transaction(async (tx) => {
    await tx
      .update(users)
      .set({ passwordHash, mustChangePassword: false, updatedAt: clock.now() })
      .where(eq(users.id, userId))
    // A forced change (admin-created account) always ends other sessions.
    if (input.signOutOthers || user.mustChangePassword) await revokeOtherSessions(userId, sessionId ?? null, tx)
    await securityEvent(userId, 'password_changed', ctx, tx)
  })
}

export function assertNotPhone(password: string, phoneE164: string, field: string): void {
  const local = e164ToLocal(phoneE164)
  const p = password.replace(/[\s-]/g, '')
  if (p === local || p === phoneE164 || p === phoneE164.slice(1) || p === local.slice(1)) {
    throw new AppError(400, 'PASSWORD_SAME_AS_PHONE', 'Password equals phone', { field })
  }
}

/** Admin-initiated reset: password = local phone number, forced change, all sessions end. */
export async function resetPasswordToPhone(
  targetUserId: string,
  by: 'family_admin' | 'platform_admin',
  ctx: ReqCtx,
): Promise<void> {
  const [user] = await db().select({ phone: users.phone }).from(users).where(eq(users.id, targetUserId))
  if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found')
  const passwordHash = await hashPassword(e164ToLocal(user.phone))
  await db().transaction(async (tx) => {
    await tx
      .update(users)
      .set({ passwordHash, mustChangePassword: true, updatedAt: clock.now() })
      .where(eq(users.id, targetUserId))
    await revokeOtherSessions(targetUserId, null, tx)
    await securityEvent(targetUserId, 'password_reset_by_admin', ctx, tx)
  })
  logger().info('password reset to phone', { by })
}

export async function startEmailVerification(userId: string, email: string, locale: 'bn' | 'en'): Promise<void> {
  const token = randomToken(32)
  await db()
    .insert(emailVerifications)
    .values({ userId, email, tokenHash: sha256(token), expiresAt: new Date(clock.nowMs() + VERIFY_TTL_MS) })
  const { subject, text } = mailCopy('verify', locale, `${env().APP_URL}/verify-email?token=${token}`)
  await sendMail(email, subject, text)
}

export async function setEmail(userId: string, email: string, locale: 'bn' | 'en'): Promise<void> {
  const taken = await db().select({ id: users.id }).from(users).where(eq(users.email, email))
  if (taken.some((u) => u.id !== userId)) throw new AppError(409, 'CONFLICT', 'Email in use', { field: 'email' })
  await db().update(users).set({ email, emailVerifiedAt: null, updatedAt: clock.now() }).where(eq(users.id, userId))
  await startEmailVerification(userId, email, locale)
}

export async function verifyEmail(token: string): Promise<void> {
  const now = clock.now()
  const [row] = await db()
    .select()
    .from(emailVerifications)
    .where(and(eq(emailVerifications.tokenHash, sha256(token)), isNull(emailVerifications.usedAt)))
  if (!row) throw new AppError(400, 'TOKEN_INVALID', 'Invalid token')
  if (row.expiresAt <= now) throw new AppError(400, 'TOKEN_EXPIRED', 'Expired token')
  await db().transaction(async (tx) => {
    await tx.update(emailVerifications).set({ usedAt: now }).where(eq(emailVerifications.id, row.id))
    await tx
      .update(users)
      .set({ emailVerifiedAt: now, updatedAt: now })
      .where(and(eq(users.id, row.userId), eq(users.email, row.email ?? '')))
    await securityEvent(row.userId, 'email_verified', {}, tx)
  })
}

/** Always succeeds outwardly; only verified emails get a link (never reveals registration). */
export async function requestPasswordReset(phone: string): Promise<void> {
  const wait = takeToken(`reset:phone:${phone}`, LIMITS.resetPerPhone.limit, LIMITS.resetPerPhone.windowMs)
  if (wait) return
  const [user] = await db().select().from(users).where(eq(users.phone, phone))
  if (!user?.email || !user.emailVerifiedAt) return
  const token = randomToken(32)
  await db()
    .insert(passwordResets)
    .values({
      userId: user.id,
      email: user.email,
      tokenHash: sha256(token),
      expiresAt: new Date(clock.nowMs() + RESET_TTL_MS),
    })
  const { subject, text } = mailCopy('reset', user.locale, `${env().APP_URL}/reset-password?token=${token}`)
  await sendMail(user.email, subject, text).catch(() => {})
}

async function findResetToken(token: string) {
  const [row] = await db()
    .select()
    .from(passwordResets)
    .where(and(eq(passwordResets.tokenHash, sha256(token)), isNull(passwordResets.usedAt)))
  if (!row) throw new AppError(400, 'TOKEN_INVALID', 'Invalid token')
  if (row.expiresAt <= clock.now()) throw new AppError(400, 'TOKEN_EXPIRED', 'Expired token')
  return row
}

export async function checkResetToken(token: string): Promise<void> {
  await findResetToken(token)
}

export async function resetPasswordWithToken(token: string, password: string, ctx: ReqCtx): Promise<void> {
  const row = await findResetToken(token)
  const [user] = await db().select({ phone: users.phone }).from(users).where(eq(users.id, row.userId))
  if (!user) throw new AppError(400, 'TOKEN_INVALID', 'Invalid token')
  assertNotPhone(password, user.phone, 'password')
  const passwordHash = await hashPassword(password)
  await db().transaction(async (tx) => {
    await tx.update(passwordResets).set({ usedAt: clock.now() }).where(eq(passwordResets.id, row.id))
    await tx
      .update(users)
      .set({ passwordHash, mustChangePassword: false, updatedAt: clock.now() })
      .where(eq(users.id, row.userId))
    await revokeOtherSessions(row.userId, null, tx)
    await securityEvent(row.userId, 'password_reset_by_email', ctx, tx)
  })
}

export async function activeResetTokens(userId: string) {
  return db()
    .select({ id: passwordResets.id })
    .from(passwordResets)
    .where(
      and(eq(passwordResets.userId, userId), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, clock.now())),
    )
}
