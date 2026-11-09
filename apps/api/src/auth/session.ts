import { sessions } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { and, eq, gt, isNull, ne } from 'drizzle-orm'
import type { Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { createMiddleware } from 'hono/factory'
import { env } from '../config'
import { type DbOrTx, db } from '../db'
import type { AppEnv } from '../http/types'
import { deviceLabel } from './device-label'
import { randomToken, sha256 } from './tokens'

export const SESSION_COOKIE = 'jt_sid'
const DAY = 86_400_000
export const REMEMBER_MS = 30 * DAY
export const SHORT_SESSION_MS = 12 * 3_600_000

export type HasHeaders = { req: { header: (name: string) => string | undefined } }

export function clientIp(c: HasHeaders): string {
  const fwd = c.req.header('x-forwarded-for')
  return (fwd?.split(',')[0] ?? '').trim() || 'local'
}

export async function createSession(
  userId: string,
  opts: { remember: boolean; userAgent: string; ip: string },
  tx: DbOrTx = db(),
): Promise<{ token: string; sessionId: string }> {
  const token = randomToken(32)
  const now = clock.nowMs()
  const [row] = await tx
    .insert(sessions)
    .values({
      userId,
      tokenHash: sha256(token),
      deviceLabel: deviceLabel(opts.userAgent),
      userAgent: opts.userAgent.slice(0, 400),
      ip: opts.ip,
      remember: opts.remember,
      createdAt: new Date(now),
      lastSeenAt: new Date(now),
      expiresAt: new Date(now + (opts.remember ? REMEMBER_MS : SHORT_SESSION_MS)),
    })
    .returning({ id: sessions.id })
  if (!row) throw new Error('session insert failed')
  return { token, sessionId: row.id }
}

export function setSessionCookie(c: Context, token: string, remember: boolean): void {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env().APP_URL.startsWith('https://'),
    sameSite: 'Lax',
    path: '/',
    ...(remember ? { maxAge: REMEMBER_MS / 1000 } : {}),
  })
}

export function clearSessionCookie(c: Context): void {
  deleteCookie(c, SESSION_COOKIE, { path: '/' })
}

/** Load the session (if any) and slide its expiry. Never rejects — guards decide. */
export const loadSession = createMiddleware<AppEnv>(async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE)
  if (token) {
    const now = clock.now()
    const [s] = await db()
      .select({
        id: sessions.id,
        userId: sessions.userId,
        lastSeenAt: sessions.lastSeenAt,
        remember: sessions.remember,
      })
      .from(sessions)
      .where(and(eq(sessions.tokenHash, sha256(token)), isNull(sessions.revokedAt), gt(sessions.expiresAt, now)))
    if (s) {
      c.set('sessionId', s.id)
      c.set('sessionUserId', s.userId)
      const idle = now.getTime() - s.lastSeenAt.getTime()
      if (idle > 60_000) {
        const patch: { lastSeenAt: Date; expiresAt?: Date } = { lastSeenAt: now }
        if (s.remember && idle > DAY) patch.expiresAt = new Date(now.getTime() + REMEMBER_MS)
        await db().update(sessions).set(patch).where(eq(sessions.id, s.id))
      }
    }
  }
  await next()
})

export async function revokeSession(sessionId: string, userId: string): Promise<boolean> {
  const rows = await db()
    .update(sessions)
    .set({ revokedAt: clock.now() })
    .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId), isNull(sessions.revokedAt)))
    .returning({ id: sessions.id })
  return rows.length > 0
}

export async function revokeOtherSessions(
  userId: string,
  keepSessionId: string | null,
  tx: DbOrTx = db(),
): Promise<number> {
  const rows = await tx
    .update(sessions)
    .set({ revokedAt: clock.now() })
    .where(
      and(
        eq(sessions.userId, userId),
        isNull(sessions.revokedAt),
        keepSessionId ? ne(sessions.id, keepSessionId) : undefined,
      ),
    )
    .returning({ id: sessions.id })
  return rows.length
}

export async function listSessions(userId: string) {
  return db()
    .select({
      id: sessions.id,
      deviceLabel: sessions.deviceLabel,
      createdAt: sessions.createdAt,
      lastSeenAt: sessions.lastSeenAt,
      appLockEnabled: sessions.appLockEnabled,
    })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt), gt(sessions.expiresAt, clock.now())))
    .orderBy(sessions.lastSeenAt)
}
