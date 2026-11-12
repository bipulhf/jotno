import { createHmac, timingSafeEqual } from 'node:crypto'
import { pushSubscriptions } from '@jotno/db/schema/notifications'
import { clock } from '@jotno/shared/clock'
import { and, eq, sql } from 'drizzle-orm'
import webpush from 'web-push'
import { env } from '../config'
import { db } from '../db'
import { logger } from '../logger'
import { type PushPayload, setPushSender } from './notify'

/** Hosts of the browsers' push services. The server sends requests to subscription endpoints, so nothing else is accepted. */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^android\.googleapis\.com$/,
  /^[a-z0-9-]+\.push\.services\.mozilla\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/,
  /^[a-z0-9-]+\.push\.apple\.com$/,
]

export function isPushServiceUrl(raw: string): boolean {
  try {
    const u = new URL(raw)
    return (
      u.protocol === 'https:' &&
      u.port === '' &&
      u.username === '' &&
      u.password === '' &&
      PUSH_HOSTS.some((re) => re.test(u.hostname))
    )
  } catch {
    return false
  }
}

/** Real Web Push (VAPID) sender; installed when PUSH_MODE=webpush and keys are set (03 §8). */
export function installWebPush(): void {
  const e = env()
  if (e.PUSH_MODE !== 'webpush' || !e.VAPID_PUBLIC_KEY || !e.VAPID_PRIVATE_KEY) return
  webpush.setVapidDetails(e.VAPID_SUBJECT, e.VAPID_PUBLIC_KEY, e.VAPID_PRIVATE_KEY)
  setPushSender(async (userId: string, payload: PushPayload) => {
    const subs = await db().select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId))
    const body = JSON.stringify({
      ...payload,
      snoozeToken: payload.data?.reminderId ? snoozeToken(String(payload.data.reminderId), userId) : undefined,
    })
    for (const s of subs) {
      // rows saved before endpoints were checked
      if (!isPushServiceUrl(s.endpoint)) continue
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
          TTL: 3600,
        })
        await db()
          .update(pushSubscriptions)
          .set({ lastSuccessAt: clock.now(), failureCount: 0 })
          .where(eq(pushSubscriptions.id, s.id))
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) await db().delete(pushSubscriptions).where(eq(pushSubscriptions.id, s.id))
        else {
          await db()
            .update(pushSubscriptions)
            .set({ failureCount: sql`${pushSubscriptions.failureCount} + 1` })
            .where(eq(pushSubscriptions.id, s.id))
          logger().warn('push failed', { status: status ?? 0 })
        }
      }
    }
  })
}

export const vapidPublicKey = () => env().VAPID_PUBLIC_KEY

export async function saveSubscription(
  userId: string,
  sessionId: string | null,
  sub: { endpoint: string; keys: { p256dh: string; auth: string } },
  userAgent: string,
): Promise<void> {
  await db()
    .insert(pushSubscriptions)
    .values({
      userId,
      sessionId,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      userAgent: userAgent.slice(0, 200),
    })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { userId, sessionId, p256dh: sub.keys.p256dh, auth: sub.keys.auth, failureCount: 0 },
      // the same browser signing in as someone else sends the same keys; knowing only another person's endpoint
      // is not enough to take their subscription over
      setWhere: sql`${pushSubscriptions.userId} = ${userId} or (${pushSubscriptions.p256dh} = ${sub.keys.p256dh} and ${pushSubscriptions.auth} = ${sub.keys.auth})`,
    })
}

export async function removeSubscription(userId: string, endpoint: string): Promise<void> {
  await db()
    .delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)))
}

const secret = () => `${env().VAPID_PRIVATE_KEY || 'jotno-dev'}:snooze`

/** Short-lived token in the push payload so the notification's Snooze action works without a page (03 §8). */
export function snoozeToken(reminderId: string, userId: string, ttlMs = 24 * 3_600_000): string {
  const exp = clock.nowMs() + ttlMs
  const msg = `${reminderId}.${userId}.${exp}`
  return `${msg}.${createHmac('sha256', secret()).update(msg).digest('base64url')}`
}

export function readSnoozeToken(token: string): { reminderId: string; userId: string } | null {
  const [reminderId, userId, exp, mac] = token.split('.')
  if (!reminderId || !userId || !exp || !mac) return null
  const want = createHmac('sha256', secret()).update(`${reminderId}.${userId}.${exp}`).digest('base64url')
  const a = Buffer.from(mac)
  const b = Buffer.from(want)
  if (a.length !== b.length || !timingSafeEqual(a, b) || Number(exp) < clock.nowMs()) return null
  return { reminderId, userId }
}
