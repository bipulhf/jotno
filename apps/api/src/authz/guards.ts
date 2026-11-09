import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'
import { AppError } from '../http/errors'
import type { AppEnv } from '../http/types'
import { type Actor, isFamilyAdmin, loadActor } from './actor'

/** Routes reachable while `must_change_password` is set (01 §3.3, 03 §5.1). */
const PASSWORD_GATE_ALLOW = new Set(['POST /api/v1/auth/change-password', 'POST /api/v1/auth/logout', 'GET /api/v1/me'])

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const userId = c.get('sessionUserId')
  if (!userId) throw new AppError(401, 'UNAUTHENTICATED', 'Login required')
  const actor = await loadActor(userId)
  if (!actor) throw new AppError(401, 'UNAUTHENTICATED', 'Login required')
  if (actor.disabled && !(c.req.method === 'POST' && c.req.path === '/api/v1/auth/logout')) {
    throw new AppError(403, 'FAMILY_DISABLED', 'Family disabled')
  }
  if (actor.mustChangePassword && !PASSWORD_GATE_ALLOW.has(`${c.req.method} ${c.req.path}`)) {
    throw new AppError(403, 'PASSWORD_CHANGE_REQUIRED', 'Password change required')
  }
  c.set('actor', actor)
  await next()
})

export function actorOf(c: Context<AppEnv>): Actor {
  const a = c.get('actor')
  if (!a) throw new AppError(401, 'UNAUTHENTICATED', 'Login required')
  return a
}

/** Owner/admin only. Members get 403 (they can see the family, so existence isn't secret). */
export const requireFamilyAdmin = createMiddleware<AppEnv>(async (c, next) => {
  if (!isFamilyAdmin(actorOf(c))) throw new AppError(403, 'FORBIDDEN', 'Admins only')
  await next()
})

export const requireOwner = createMiddleware<AppEnv>(async (c, next) => {
  if (actorOf(c).role !== 'owner') throw new AppError(403, 'FORBIDDEN', 'Owner only')
  await next()
})

export const requirePlatformAdmin = createMiddleware<AppEnv>(async (c, next) => {
  if (!actorOf(c).isPlatformAdmin) throw new AppError(403, 'FORBIDDEN', 'Platform admins only')
  await next()
})
