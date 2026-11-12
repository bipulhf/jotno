import { users } from '@jotno/db/schema/identity'
import { reminders } from '@jotno/db/schema/reminders'
import { clock } from '@jotno/shared/clock'
import { toLocalDate } from '@jotno/shared/dates'
import { isoDateSchema } from '@jotno/shared/schemas/common'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { LIMITS, takeToken } from '../auth/rate-limit'
import { actorOf, requireAuth } from '../authz/guards'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { uuidParams } from '../http/params'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { notify } from '../services/notify'
import {
  customReminder,
  deleteReminder,
  listReminders,
  remindersFromRecord,
  setFamilySlots,
  snoozeReminder,
  updateReminder,
  vaccineReminder,
} from '../services/reminders'
import {
  isPushServiceUrl,
  readSnoozeToken,
  removeSubscription,
  saveSubscription,
  vapidPublicKey,
} from '../services/webpush'

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const uuids = z.array(z.string().uuid()).max(15).optional()
const CustomSchedule = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('once'),
    at: z
      .array(z.string().datetime({ offset: true }))
      .min(1)
      .max(10),
  }),
  z.object({
    type: z.literal('repeat'),
    every: z.enum(['day', 'week', 'month']),
    time: hhmm,
    start: isoDateSchema,
    end: isoDateSchema.nullable(),
  }),
])
const Slots = z.object({ morning: hhmm, noon: hhmm, evening: hhmm, night: hhmm })
const PREF_KEYS = ['medicine', 'follow_up', 'vaccine', 'custom', 'ready_to_check', 'plan'] as const

/** Reminders & push (01 §8, 03 §8). */
export const reminderRoutes = new Hono<AppEnv>()
  // `today` (Asia/Dhaka, server clock) lets the client split Today / Upcoming without trusting the phone's clock.
  .get('/reminders', requireAuth, async (c) =>
    c.json({ reminders: await listReminders(actorOf(c)), today: toLocalDate(clock.now()) }),
  )
  .post(
    '/reminders/from-record/:id',
    requireAuth,
    uuidParams,
    v(
      'json',
      z.object({
        prescriptionItemIds: z.array(z.string().uuid()).max(30),
        followUp: z.boolean().default(false),
        recipientMemberIds: uuids,
      }),
    ),
    async (c) => c.json({ ids: await remindersFromRecord(actorOf(c), c.req.param('id'), c.req.valid('json')) }, 201),
  )
  .post(
    '/reminders/vaccine',
    requireAuth,
    v('json', z.object({ memberId: z.string().uuid(), scheduleItemId: z.string().uuid(), recipientMemberIds: uuids })),
    async (c) => {
      const b = c.req.valid('json')
      return c.json({ id: await vaccineReminder(actorOf(c), b.memberId, b.scheduleItemId, b.recipientMemberIds) }, 201)
    },
  )
  .post(
    '/reminders',
    requireAuth,
    v(
      'json',
      z.object({
        memberId: z.string().uuid(),
        kind: z.enum(['custom', 'follow_up']).optional(),
        title: z.string().trim().min(1).max(120),
        body: z.string().trim().max(300).nullable().optional(),
        schedule: CustomSchedule,
        recipientMemberIds: uuids,
      }),
    ),
    async (c) => c.json({ id: await customReminder(actorOf(c), c.req.valid('json')) }, 201),
  )
  .patch(
    '/reminders/:id',
    requireAuth,
    uuidParams,
    v(
      'json',
      z.object({
        title: z.string().trim().min(1).max(120).optional(),
        active: z.boolean().optional(),
        pausedUntil: z.string().datetime({ offset: true }).nullable().optional(),
        schedule: CustomSchedule.optional(),
        recipientMemberIds: uuids,
      }),
    ),
    async (c) => {
      await updateReminder(actorOf(c), c.req.param('id'), c.req.valid('json'))
      return c.json({ ok: true })
    },
  )
  .delete('/reminders/:id', requireAuth, uuidParams, async (c) => {
    await deleteReminder(actorOf(c), c.req.param('id'))
    return c.json({ ok: true })
  })
  .post('/reminders/:id/snooze', requireAuth, uuidParams, async (c) => {
    await snoozeReminder(actorOf(c).familyId, c.req.param('id'))
    return c.json({ ok: true })
  })
  // from the notification's action button: the service worker may have no page, so a signed token is enough
  .post('/reminders/snooze-by-token', v('json', z.object({ token: z.string().max(400) })), async (c) => {
    const t = readSnoozeToken(c.req.valid('json').token)
    if (!t) throw notFound()
    const [r] = await db()
      .select({ familyId: reminders.familyId })
      .from(reminders)
      .where(eq(reminders.id, t.reminderId))
    if (!r) throw notFound()
    await snoozeReminder(r.familyId, t.reminderId)
    return c.json({ ok: true })
  })
  .put('/family/reminder-slots', requireAuth, v('json', Slots), async (c) =>
    c.json({ reminderSlots: await setFamilySlots(actorOf(c), c.req.valid('json')) }),
  )
  .get('/push/key', requireAuth, (c) => c.json({ key: vapidPublicKey() || null }))
  .post(
    '/push/subscribe',
    requireAuth,
    v(
      'json',
      z.object({
        endpoint: z.string().url().max(1000).refine(isPushServiceUrl, 'VALIDATION_FAILED'),
        keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
      }),
    ),
    async (c) => {
      await saveSubscription(
        actorOf(c).userId,
        c.get('sessionId') ?? null,
        c.req.valid('json'),
        c.req.header('user-agent') ?? '',
      )
      return c.json({ ok: true })
    },
  )
  .post('/push/unsubscribe', requireAuth, v('json', z.object({ endpoint: z.string().max(1000) })), async (c) => {
    await removeSubscription(actorOf(c).userId, c.req.valid('json').endpoint)
    return c.json({ ok: true })
  })
  .post('/push/test', requireAuth, async (c) => {
    const a = actorOf(c)
    const wait = await takeToken(`pushtest:${a.userId}`, LIMITS.pushTestPerUser.limit, LIMITS.pushTestPerUser.windowMs)
    if (wait) throw new AppError(429, 'RATE_LIMITED', 'Too many test notifications', { retryAfterSec: wait })
    await notify(a.userId, {
      title: a.locale === 'bn' ? 'যত্ন: পরীক্ষামূলক নোটিফিকেশন' : 'Jotno: test notification',
      body: a.locale === 'bn' ? 'রিমাইন্ডার এভাবেই আসবে।' : 'This is how reminders will arrive.',
      url: '/app/settings',
      tag: 'test',
    })
    return c.json({ ok: true })
  })
  .get('/me/notifications', requireAuth, async (c) => {
    const [u] = await db()
      .select({ p: users.notificationPrefs })
      .from(users)
      .where(eq(users.id, actorOf(c).userId))
    return c.json(Object.fromEntries(PREF_KEYS.map((k) => [k, u?.p[k] !== false])))
  })
  .put(
    '/me/notifications',
    requireAuth,
    v('json', z.object(Object.fromEntries(PREF_KEYS.map((k) => [k, z.boolean()])))),
    async (c) => {
      const prefs = c.req.valid('json') as Record<string, boolean>
      await db()
        .update(users)
        .set({ notificationPrefs: prefs })
        .where(eq(users.id, actorOf(c).userId))
      return c.json(prefs)
    },
  )
