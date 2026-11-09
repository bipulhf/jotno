import { testRoutesEnabled } from '@jotno/shared/env'
import { Hono } from 'hono'
import { loadSession } from './auth/session'
import { env } from './config'
import { errorBody, handleError } from './http/errors'
import { accessLog, baseSecurityHeaders, csrf, requestId } from './http/middleware'
import type { AppEnv } from './http/types'
import { registerAllJobs } from './jobs/registry'
import { authRoutes } from './routes/auth'
import { familyRoutes } from './routes/family'
import { healthRoutes } from './routes/health'
import { invitationRoutes } from './routes/invitations'
import { meRoutes } from './routes/me'
import { memberRoutes } from './routes/members'
import { testRoutes } from './test-routes'

/** All `/api/v1` domain routers. Chained so the typed RPC client sees every route. */
export function buildV1() {
  return new Hono<AppEnv>()
    .use(loadSession)
    .route('/auth', authRoutes)
    .route('/me', meRoutes)
    .route('/family', familyRoutes)
    .route('/members', memberRoutes)
    .route('/invitations', invitationRoutes)
}

export function createApp() {
  registerAllJobs()
  const app = new Hono<AppEnv>()
  app.use('*', requestId)
  app.use('*', accessLog)
  app.use('*', baseSecurityHeaders)
  app.use('/api/*', csrf)
  app.onError(handleError)
  app.notFound((c) => c.json(errorBody('NOT_FOUND', 'Not found'), 404))

  const v1 = buildV1()
  const routes = app.route('/api/health', healthRoutes).route('/api/v1', v1)

  if (testRoutesEnabled(env())) {
    app.route('/api/__test', testRoutes)
  }
  return routes
}

export type AppType = ReturnType<typeof createApp>
