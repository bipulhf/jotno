import { plans } from '@jotno/db/schema/core'
import type { ContactInput } from '@jotno/shared/schemas/site'
import type { PublicPlanDto } from '@jotno/shared/types/site'
import { asc, eq } from 'drizzle-orm'
import type { z } from 'zod'
import { LIMITS, takeToken } from '../auth/rate-limit'
import { env } from '../config'
import { db } from '../db'
import { AppError } from '../http/errors'
import { logger } from '../logger'
import { sendMail } from './mailer'

type Contact = z.output<typeof ContactInput>

/** Active plans for the public pricing page, cheapest first. */
export async function publicPlans(): Promise<PublicPlanDto[]> {
  const rows = await db().select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.priceMonthBdt))
  return rows.map((p) => ({
    code: p.code,
    nameBn: p.nameBn,
    nameEn: p.nameEn,
    priceMonthBdt: Number(p.priceMonthBdt),
    priceYearBdt: Number(p.priceYearBdt),
    limits: p.limits,
  }))
}

/** The address contact messages go to: CONTACT_TO, else the sender address in MAIL_FROM. */
export function contactRecipient(): string {
  const e = env()
  if (e.CONTACT_TO) return e.CONTACT_TO
  return /<([^>]+)>/.exec(e.MAIL_FROM)?.[1] ?? e.MAIL_FROM
}

/** Email a contact-form message to the team. Bots that fill the hidden field get a quiet success. */
export async function sendContact(input: Contact, ctx: { ip: string }): Promise<void> {
  if (input.website) return
  const wait = await takeToken(`contact:ip:${ctx.ip}`, LIMITS.contactPerIp.limit, LIMITS.contactPerIp.windowMs)
  if (wait) throw new AppError(429, 'RATE_LIMITED', 'Too many messages', { retryAfterSec: wait })
  const replyTo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.reply) ? input.reply : undefined
  const text = [`Name: ${input.name}`, `Reply to: ${input.reply}`, '', input.message].join('\n')
  try {
    await sendMail(contactRecipient(), `Jotno contact: ${input.name.slice(0, 60)}`, text, { replyTo })
  } catch {
    // never log what the person wrote; the mailer already logged the transport error
    logger().warn('contact message not sent')
    throw new AppError(503, 'INTERNAL', 'Could not send the message')
  }
}
