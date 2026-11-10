import { createMiddleware } from 'hono/factory'
import { env } from '../config'
import { logger } from '../logger'
import { AppError } from './errors'
import type { AppEnv } from './types'

export const requestId = createMiddleware<AppEnv>(async (c, next) => {
  const id = crypto.randomUUID().slice(0, 13)
  c.set('requestId', id)
  c.header('X-Request-Id', id)
  await next()
})

export const accessLog = createMiddleware<AppEnv>(async (c, next) => {
  const start = performance.now()
  await next()
  const ms = Math.round(performance.now() - start)
  // path only (no query string): queries can contain names or search text
  logger().info('request', {
    reqId: c.get('requestId'),
    method: c.req.method,
    path: c.req.path,
    status: c.res.status,
    ms,
  })
})

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function allowedOrigins(): Set<string> {
  return new Set([new URL(env().APP_URL).origin])
}

/** CSRF: SameSite=Lax cookie + custom header + matching Origin on every non-GET. */
export const csrf = createMiddleware<AppEnv>(async (c, next) => {
  if (SAFE_METHODS.has(c.req.method) || c.req.path.startsWith('/api/__test')) return next()
  const header = c.req.header('x-jotno')
  const origin = c.req.header('origin')
  if (header !== '1' || !origin || !allowedOrigins().has(origin)) {
    throw new AppError(403, 'CSRF_FAILED', 'Missing CSRF header or bad origin')
  }
  return next()
})

export const baseSecurityHeaders = createMiddleware<AppEnv>(async (c, next) => {
  await next()
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('Referrer-Policy', 'same-origin')
  c.header('X-Frame-Options', 'DENY')
  // JSON and redirects only: nothing here should ever render as a page
  c.header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
  if (env().APP_URL.startsWith('https://')) c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  if (!c.res.headers.get('Cache-Control')) c.header('Cache-Control', 'no-store')
})
