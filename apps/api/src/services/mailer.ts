import nodemailer, { type Transporter } from 'nodemailer'
import { env } from '../config'
import { logger } from '../logger'

let transport: Transporter | null = null

function mailer(): Transporter {
  if (!transport) transport = nodemailer.createTransport(env().SMTP_URL)
  return transport
}

export async function sendMail(
  to: string,
  subject: string,
  text: string,
  opts: { replyTo?: string | undefined } = {},
): Promise<void> {
  try {
    await mailer().sendMail({
      from: env().MAIL_FROM,
      to,
      subject,
      text,
      ...(opts.replyTo ? { replyTo: opts.replyTo } : {}),
    })
  } catch (e) {
    logger().error('mail send failed', { err: e instanceof Error ? e.message : String(e) })
    throw e
  }
}

const COPY = {
  verify: {
    en: {
      subject: 'Verify your email for Jotno',
      body: (url: string) =>
        `Open this link to verify your email:\n\n${url}\n\nIf you didn't ask for this, ignore this email.`,
    },
    bn: {
      subject: 'যত্ন-এ আপনার ইমেইল যাচাই করুন',
      body: (url: string) => `ইমেইল যাচাই করতে এই লিংকটি খুলুন:\n\n${url}\n\nআপনি এটি না চাইলে ইমেইলটি উপেক্ষা করুন।`,
    },
  },
  reset: {
    en: {
      subject: 'Reset your Jotno password',
      body: (url: string) =>
        `Open this link within 30 minutes to set a new password:\n\n${url}\n\nIf you didn't ask for this, ignore this email.`,
    },
    bn: {
      subject: 'যত্ন-এর পাসওয়ার্ড নতুন করে ঠিক করুন',
      body: (url: string) =>
        `৩০ মিনিটের মধ্যে এই লিংকটি খুলে নতুন পাসওয়ার্ড দিন:\n\n${url}\n\nআপনি এটি না চাইলে ইমেইলটি উপেক্ষা করুন।`,
    },
  },
} as const

export function mailCopy(kind: keyof typeof COPY, locale: 'bn' | 'en', url: string) {
  const c = COPY[kind][locale]
  return { subject: c.subject, text: c.body(url) }
}
