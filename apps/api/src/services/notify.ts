import { users } from '@jotno/db/schema/identity'
import { pushSink } from '@jotno/db/schema/notifications'
import { clock } from '@jotno/shared/clock'
import { toBanglaDigits } from '@jotno/shared/digits'
import { and, desc, eq, gt } from 'drizzle-orm'
import { env } from '../config'
import { db } from '../db'

export type PushPayload = {
  title: string
  body: string
  url: string
  tag?: string
  data?: Record<string, unknown>
  actions?: { action: string; title: string }[]
}

type Sender = (userId: string, payload: PushPayload) => Promise<void>

/** Sink sender (tests): store the payload; the web-push sender replaces this in phase 6. */
const sinkSender: Sender = async (userId, payload) => {
  await db().insert(pushSink).values({ userId, payload, createdAt: clock.now() })
}

let sender: Sender = sinkSender
export function setPushSender(s: Sender): void {
  sender = s
}

export async function notify(userId: string, payload: PushPayload): Promise<void> {
  if (env().PUSH_MODE === 'sink') return sinkSender(userId, payload)
  return sender(userId, payload)
}

const COPY = {
  bn: (n: number) => ({
    title: 'যত্ন',
    body: n > 1 ? `${toBanglaDigits(n)}টি ডকুমেন্ট দেখে নেওয়ার জন্য তৈরি` : 'একটি ডকুমেন্ট দেখে নেওয়ার জন্য তৈরি',
  }),
  en: (n: number) => ({
    title: 'Jotno',
    body: n > 1 ? `${n} documents ready to check` : 'A document is ready to check',
  }),
}

/** "{N} document(s) ready to check" to the uploader, coalesced within 60 s (05 §1.5.10). */
export async function notifyReviewReady(userId: string): Promise<void> {
  const [u] = await db()
    .select({ locale: users.locale, prefs: users.notificationPrefs })
    .from(users)
    .where(eq(users.id, userId))
  if (u?.prefs.ready_to_check === false) return
  const locale = u?.locale ?? 'bn'
  if (env().PUSH_MODE === 'sink') {
    const since = new Date(clock.nowMs() - 60_000)
    const [recent] = await db()
      .select()
      .from(pushSink)
      .where(and(eq(pushSink.userId, userId), gt(pushSink.createdAt, since)))
      .orderBy(desc(pushSink.createdAt))
    if (recent && recent.payload.tag === 'review-ready') {
      const n = Number(recent.payload.count ?? 1) + 1
      await db()
        .update(pushSink)
        .set({ payload: { ...recent.payload, ...COPY[locale](n), count: n } })
        .where(eq(pushSink.id, recent.id))
      return
    }
  }
  await notify(userId, {
    ...COPY[locale](1),
    url: '/app/review',
    tag: 'review-ready',
    data: { count: 1 },
  } as PushPayload & { count?: number })
}
