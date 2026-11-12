import { randomInt } from 'node:crypto'
import { phoneCodes } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import { LIMITS, takeToken } from '../auth/rate-limit'
import { sha256 } from '../auth/tokens'
import { db } from '../db'
import { AppError } from '../http/errors'
import { sendSms } from './sms'

export type CodePurpose = 'signup' | 'reset'

const CODE_TTL_MS = 10 * 60_000
const MAX_ATTEMPTS = 5

const hashOf = (phone: string, purpose: CodePurpose, code: string) => sha256(`${purpose}:${phone}:${code}`)

const COPY = {
  signup: {
    en: (code: string) =>
      `Jotno: ${code} is your code to create your account. It works for 10 minutes. Do not share it.`,
    bn: (code: string) => `যত্ন: অ্যাকাউন্ট খোলার কোড ${code}। ১০ মিনিট কাজ করবে। কাউকে জানাবেন না।`,
  },
  reset: {
    en: (code: string) =>
      `Jotno: ${code} is your code to set a new password. It works for 10 minutes. Do not share it.`,
    bn: (code: string) => `যত্ন: নতুন পাসওয়ার্ড দেওয়ার কোড ${code}। ১০ মিনিট কাজ করবে। কাউকে জানাবেন না।`,
  },
} as const

/** Seconds to wait before another code may go to this phone or from this network; 0 when one may be sent now. */
export async function codeSendWait(phone: string, ip: string): Promise<number> {
  const perIp = await takeToken(`sms:ip:${ip}`, LIMITS.smsPerIp.limit, LIMITS.smsPerIp.windowMs)
  if (perIp) return perIp
  return takeToken(`sms:phone:${phone}`, LIMITS.smsPerPhone.limit, LIMITS.smsPerPhone.windowMs)
}

/** Create a fresh six-digit code (older ones for the same purpose stop working) and send it by SMS. */
export async function sendPhoneCode(phone: string, purpose: CodePurpose, locale: 'bn' | 'en'): Promise<void> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const now = clock.now()
  await db().transaction(async (tx) => {
    await tx
      .update(phoneCodes)
      .set({ usedAt: now })
      .where(and(eq(phoneCodes.phone, phone), eq(phoneCodes.purpose, purpose), isNull(phoneCodes.usedAt)))
    await tx.insert(phoneCodes).values({
      phone,
      purpose,
      codeHash: hashOf(phone, purpose, code),
      expiresAt: new Date(now.getTime() + CODE_TTL_MS),
      createdAt: now,
    })
  })
  await sendSms(phone, COPY[purpose][locale](code))
}

/** Check a code and use it up. Five wrong tries end the code. */
export async function consumePhoneCode(phone: string, purpose: CodePurpose, code: string): Promise<void> {
  const now = clock.now()
  const [row] = await db()
    .select()
    .from(phoneCodes)
    .where(and(eq(phoneCodes.phone, phone), eq(phoneCodes.purpose, purpose), isNull(phoneCodes.usedAt)))
    .orderBy(desc(phoneCodes.createdAt))
    .limit(1)
  if (!row || row.attempts >= MAX_ATTEMPTS) throw new AppError(400, 'CODE_INVALID', 'Invalid code', { field: 'code' })
  if (row.expiresAt <= now) throw new AppError(400, 'CODE_EXPIRED', 'Expired code', { field: 'code' })
  if (row.codeHash !== hashOf(phone, purpose, code)) {
    await db()
      .update(phoneCodes)
      .set({ attempts: sql`${phoneCodes.attempts} + 1` })
      .where(eq(phoneCodes.id, row.id))
    throw new AppError(400, 'CODE_INVALID', 'Invalid code', { field: 'code' })
  }
  const used = await db()
    .update(phoneCodes)
    .set({ usedAt: now })
    .where(and(eq(phoneCodes.id, row.id), isNull(phoneCodes.usedAt)))
    .returning({ id: phoneCodes.id })
  if (used.length === 0) throw new AppError(400, 'CODE_INVALID', 'Invalid code', { field: 'code' })
}
