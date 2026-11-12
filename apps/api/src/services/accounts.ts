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
import { codeSendWait, consumePhoneCode, sendPhoneCode } from './phone-codes'
import { securityEvent } from './security-events'
import { smsEnabled } from './sms'

type ReqCtx = { ip: string; userAgent: string }
type Signup = z.output<typeof import('@jotno/shared/schemas/auth').SignupInput>
type Login = z.output<typeof import('@jotno/shared/schemas/auth').LoginInput>
type ChangePw = z.output<typeof import('@jotno/shared/schemas/auth').ChangePasswordInput>

export type { ChangePasswordInput, LoginInput, SignupInput }

const RESET_TTL_MS = 30 * 60_000
const VERIFY_TTL_MS = 48 * 3_600_000

/**
 * Create an account. When SMS verification is on, the first call (no `code`) texts a code to the phone and
 * returns `needsCode`; the second call carries the code and creates the account.
 */
export async function signup(
  input: Signup,
  ctx: ReqCtx,
): Promise<{ needsCode: true } | { needsCode: false; token: string; userId: string }> {
  // limits come first, so neither step can be used to test many phone numbers
  const askCode = smsEnabled() && !input.code
  const wait = askCode
    ? await codeSendWait(input.phone, ctx.ip)
    : await takeToken(`signup:ip:${ctx.ip}`, LIMITS.signupPerIp.limit, LIMITS.signupPerIp.windowMs)
  if (wait) throw new AppError(429, 'RATE_LIMITED', 'Too many sign-ups', { retryAfterSec: wait })
  const existing = await db().select({ id: users.id }).from(users).where(eq(users.phone, input.phone))
  if (existing.length > 0) throw new AppError(409, 'PHONE_TAKEN', 'Phone already registered', { field: 'phone' })
  if (input.email) {
    const taken = await db().select({ id: users.id }).from(users).where(eq(users.email, input.email))
    if (taken.length > 0) throw new AppError(409, 'CONFLICT', 'Email in use', { field: 'email' })
  }
  if (askCode) {
    await sendPhoneCode(input.phone, 'signup', input.locale)
    return { needsCode: true }
  }
  if (smsEnabled() && input.code) await consumePhoneCode(input.phone, 'signup', input.code)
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
    await tx.insert(members).values({
      familyId: family.id,
      userId: user.id,
      role: 'owner',
      displayName: input.name,
      relation: 'self',
      colorIndex: 0,
    })
    await securityEvent(user.id, 'signup', ctx, tx)
    const session = await createSession(user.id, { remember: true, ...ctx }, tx)
    return { needsCode: false as const, userId: user.id, token: session.token }
  })
  if (email) await startEmailVerification(result.userId, email, input.locale).catch(() => {})
  logger().info('signup', { phone: input.phone })
  return result
}

export async function login(
  input: Login,
  ctx: ReqCtx,
): Promise<{ token: string; userId: string; mustChangePassword: boolean }> {
  // The quick lock is per phone and network, so a stranger guessing from elsewhere cannot lock the owner out;
  // a much higher count across all networks still stops a distributed guess.
  const pairKey = `login:pair:${input.phone}:${ctx.ip}`
  const phoneKey = `login:phone:${input.phone}`
  const ipKey = `login:ip:${ctx.ip}`
  const locked = Math.max(await lockRemaining(pairKey), await lockRemaining(phoneKey))
  if (locked) throw new AppError(429, 'LOCKED_OUT', 'Locked', { retryAfterSec: locked })
  if ((await countHits(ipKey, LIMITS.loginPerIp.windowMs)) >= LIMITS.loginPerIp.limit) {
    throw new AppError(429, 'RATE_LIMITED', 'Too many attempts from this network', { retryAfterSec: 15 * 60 })
  }
  const [user] = await db().select().from(users).where(eq(users.phone, input.phone))
  const ok = user ? await verifyPassword(input.password, user.passwordHash) : await fakeVerify()
  if (!user || !ok) {
    await recordHit(pairKey)
    await recordHit(phoneKey)
    await recordHit(ipKey)
    if (user) await securityEvent(user.id, 'login_failed', ctx)
    const pairFull = (await countHits(pairKey, LIMITS.loginPerPhoneIp.windowMs)) >= LIMITS.loginPerPhoneIp.limit
    const phoneFull = (await countHits(phoneKey, LIMITS.loginPerPhone.windowMs)) >= LIMITS.loginPerPhone.limit
    if (pairFull || phoneFull) {
      await lock(phoneFull ? phoneKey : pairKey, LIMITS.loginPerPhoneIp.lockMs)
      throw new AppError(429, 'LOCKED_OUT', 'Locked', {
        retryAfterSec: Math.ceil(LIMITS.loginPerPhoneIp.lockMs / 1000),
      })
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
  await clearKey(pairKey)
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
  await assertCurrentPassword(user, input.currentPassword, 'currentPassword')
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

/** Confirm the signed-in person's password before a sensitive change; wrong tries are limited per user. */
async function assertCurrentPassword(
  user: { id: string; passwordHash: string },
  password: string,
  field: string,
): Promise<void> {
  const key = `pwcheck:user:${user.id}`
  const { limit, windowMs } = LIMITS.passwordCheckPerUser
  if ((await countHits(key, windowMs)) >= limit) {
    throw new AppError(429, 'RATE_LIMITED', 'Too many attempts', { retryAfterSec: Math.ceil(windowMs / 1000) })
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    await recordHit(key)
    throw new AppError(400, 'WRONG_PASSWORD', 'Current password wrong', { field })
  }
}

export function assertNotPhone(password: string, phoneE164: string, field: string): void {
  const local = e164ToLocal(phoneE164)
  const p = password.replace(/[\s-]/g, '')
  if (p === local || p === phoneE164 || p === phoneE164.slice(1) || p === local.slice(1)) {
    throw new AppError(400, 'PASSWORD_SAME_AS_PHONE', 'Password equals phone', { field })
  }
}

/**
 * Family-admin reset: password = local phone number, forced change, all sessions end. The platform admin has no
 * such action (it would be a way into a family's records).
 */
export async function resetPasswordToPhone(targetUserId: string, by: 'family_admin', ctx: ReqCtx): Promise<void> {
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

export async function setEmail(userId: string, email: string, password: string, locale: 'bn' | 'en'): Promise<void> {
  const [user] = await db().select().from(users).where(eq(users.id, userId))
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Login required')
  await assertCurrentPassword(user, password, 'password')
  const wait = await takeToken(
    `email:user:${userId}`,
    LIMITS.emailChangePerUser.limit,
    LIMITS.emailChangePerUser.windowMs,
  )
  if (wait) throw new AppError(429, 'RATE_LIMITED', 'Too many email changes', { retryAfterSec: wait })
  const taken = await db().select({ id: users.id }).from(users).where(eq(users.email, email))
  if (taken.some((u) => u.id !== userId)) throw new AppError(409, 'CONFLICT', 'Email in use', { field: 'email' })
  await db().update(users).set({ email, emailVerifiedAt: null, updatedAt: clock.now() }).where(eq(users.id, userId))
  await startEmailVerification(userId, email, locale)
}

/** Token links are guessed from a network, so checks are limited per IP. */
async function limitTokenChecks(ip: string): Promise<void> {
  const wait = await takeToken(`token:ip:${ip}`, LIMITS.tokenCheckPerIp.limit, LIMITS.tokenCheckPerIp.windowMs)
  if (wait) throw new AppError(429, 'RATE_LIMITED', 'Too many attempts', { retryAfterSec: wait })
}

export async function verifyEmail(token: string, ctx: ReqCtx): Promise<void> {
  await limitTokenChecks(ctx.ip)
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

/**
 * Always succeeds outwardly (never reveals registration). A registered phone gets an SMS code when SMS is on,
 * and a verified email gets a link. `sms` only says which way the app should ask for proof.
 */
export async function requestPasswordReset(phone: string, ctx: ReqCtx): Promise<{ sms: boolean }> {
  const sms = smsEnabled()
  const perIp = await takeToken(`reset:ip:${ctx.ip}`, LIMITS.resetPerIp.limit, LIMITS.resetPerIp.windowMs)
  if (perIp) throw new AppError(429, 'RATE_LIMITED', 'Too many requests', { retryAfterSec: perIp })
  const wait = await takeToken(`reset:phone:${phone}`, LIMITS.resetPerPhone.limit, LIMITS.resetPerPhone.windowMs)
  if (wait) return { sms }
  const [user] = await db().select().from(users).where(eq(users.phone, phone))
  if (!user || user.disabledAt) return { sms }
  if (sms) await sendPhoneCode(phone, 'reset', user.locale).catch(() => {})
  if (!user.email || !user.emailVerifiedAt) return { sms }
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
  return { sms }
}

/** Set a new password with the SMS code. An unknown phone fails exactly like a wrong code. */
export async function resetPasswordWithSmsCode(
  phone: string,
  code: string,
  password: string,
  ctx: ReqCtx,
): Promise<void> {
  await limitTokenChecks(ctx.ip)
  if (!smsEnabled()) throw new AppError(400, 'CODE_INVALID', 'Invalid code', { field: 'code' })
  assertNotPhone(password, phone, 'password')
  await consumePhoneCode(phone, 'reset', code)
  const [user] = await db().select({ id: users.id }).from(users).where(eq(users.phone, phone))
  if (!user) throw new AppError(400, 'CODE_INVALID', 'Invalid code', { field: 'code' })
  const passwordHash = await hashPassword(password)
  const now = clock.now()
  await db().transaction(async (tx) => {
    await tx.update(users).set({ passwordHash, mustChangePassword: false, updatedAt: now }).where(eq(users.id, user.id))
    await tx
      .update(passwordResets)
      .set({ usedAt: now })
      .where(and(eq(passwordResets.userId, user.id), isNull(passwordResets.usedAt)))
    await revokeOtherSessions(user.id, null, tx)
    await securityEvent(user.id, 'password_reset_by_sms', ctx, tx)
  })
  await clearKey(`login:phone:${phone}`)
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

export async function checkResetToken(token: string, ctx: ReqCtx): Promise<void> {
  await limitTokenChecks(ctx.ip)
  await findResetToken(token)
}

export async function resetPasswordWithToken(token: string, password: string, ctx: ReqCtx): Promise<void> {
  await limitTokenChecks(ctx.ip)
  const row = await findResetToken(token)
  const [user] = await db().select({ phone: users.phone }).from(users).where(eq(users.id, row.userId))
  if (!user) throw new AppError(400, 'TOKEN_INVALID', 'Invalid token')
  assertNotPhone(password, user.phone, 'password')
  const passwordHash = await hashPassword(password)
  await db().transaction(async (tx) => {
    // claimed inside the transaction, so two requests with the same link cannot both succeed; the person's
    // other outstanding links stop working too
    const claimed = await tx
      .update(passwordResets)
      .set({ usedAt: clock.now() })
      .where(and(eq(passwordResets.userId, row.userId), isNull(passwordResets.usedAt)))
      .returning({ id: passwordResets.id })
    if (!claimed.some((c) => c.id === row.id)) throw new AppError(400, 'TOKEN_INVALID', 'Invalid token')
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
