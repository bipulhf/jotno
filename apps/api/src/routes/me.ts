import { families, members, users } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { EmailInput, PreferencesInput } from '@jotno/shared/schemas/auth'
import type { MeDto, SessionDto } from '@jotno/shared/types/api'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { listSessions, revokeOtherSessions, revokeSession } from '../auth/session'
import { actorOf, requireAuth } from '../authz/guards'
import { db } from '../db'
import { notFound } from '../http/errors'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { setEmail } from '../services/accounts'
import { securityEvent } from '../services/security-events'

export const meRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/', async (c) => {
    const a = actorOf(c)
    const [row] = await db()
      .select({ u: users, familyName: families.name, planCode: families.planCode })
      .from(users)
      .innerJoin(members, eq(members.userId, users.id))
      .innerJoin(families, eq(families.id, members.familyId))
      .where(eq(users.id, a.userId))
    if (!row) throw notFound()
    const dto: MeDto = {
      user: {
        id: row.u.id,
        name: row.u.name,
        phone: row.u.phone,
        email: row.u.email,
        emailVerified: Boolean(row.u.emailVerifiedAt),
        locale: row.u.locale,
        theme: row.u.theme,
        textSize: row.u.textSize,
        mustChangePassword: row.u.mustChangePassword,
        isPlatformAdmin: row.u.isPlatformAdmin,
      },
      memberId: a.memberId,
      role: a.role,
      family: { id: a.familyId, name: row.familyName, planCode: row.planCode },
      notice: row.u.notice ?? null,
    }
    return c.json(dto)
  })
  .patch('/', v('json', PreferencesInput), async (c) => {
    const a = actorOf(c)
    const input = c.req.valid('json')
    await db()
      .update(users)
      .set({ ...input, updatedAt: clock.now() })
      .where(eq(users.id, a.userId))
    if (input.name) await db().update(members).set({ displayName: input.name }).where(eq(members.id, a.memberId))
    return c.json({ ok: true })
  })
  .post('/email', v('json', EmailInput), async (c) => {
    const a = actorOf(c)
    await setEmail(a.userId, c.req.valid('json').email, a.locale)
    return c.json({ ok: true })
  })
  .post('/notice/dismiss', async (c) => {
    await db()
      .update(users)
      .set({ notice: null })
      .where(eq(users.id, actorOf(c).userId))
    return c.json({ ok: true })
  })
  .get('/sessions', async (c) => {
    const current = c.get('sessionId')
    const rows = await listSessions(actorOf(c).userId)
    const list: SessionDto[] = rows
      .map((s) => ({
        id: s.id,
        deviceLabel: s.deviceLabel,
        createdAt: s.createdAt.toISOString(),
        lastSeenAt: s.lastSeenAt.toISOString(),
        current: s.id === current,
        appLockEnabled: s.appLockEnabled,
      }))
      .sort((x, y) => Number(y.current) - Number(x.current) || y.lastSeenAt.localeCompare(x.lastSeenAt))
    return c.json({ sessions: list })
  })
  .delete('/sessions/:id', async (c) => {
    const ok = await revokeSession(c.req.param('id'), actorOf(c).userId)
    if (!ok) throw notFound()
    return c.json({ ok: true })
  })
  .post('/sessions/revoke-others', async (c) => {
    const a = actorOf(c)
    const n = await revokeOtherSessions(a.userId, c.get('sessionId') ?? null)
    await securityEvent(a.userId, 'sessions_revoked')
    return c.json({ ok: true, revoked: n })
  })
