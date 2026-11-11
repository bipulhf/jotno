import { testRoutesEnabled } from '@jotno/shared/env'
import { Hono } from 'hono'
import { loadSession } from './auth/session'
import { env } from './config'
import { errorBody, handleError } from './http/errors'
import { accessLog, baseSecurityHeaders, csrf, requestId } from './http/middleware'
import type { AppEnv } from './http/types'
import { registerAllJobs } from './jobs/registry'
import { accountRoutes } from './routes/account'
import { adminRoutes } from './routes/admin'
import { authRoutes } from './routes/auth'
import { chatRoutes } from './routes/chat'
import { drugRoutes } from './routes/drugs'
import { episodeRoutes } from './routes/episodes'
import { familyRoutes } from './routes/family'
import { feedbackRoutes } from './routes/feedback'
import { fileRoutes } from './routes/files'
import { healthRoutes } from './routes/health'
import { invitationRoutes } from './routes/invitations'
import { meRoutes } from './routes/me'
import { memberRoutes } from './routes/members'
import { recordRoutes } from './routes/records'
import { reminderRoutes } from './routes/reminders'
import { reviewRoutes } from './routes/review'
import { searchRoutes } from './routes/search'
import { publicRoutes, sharingRoutes } from './routes/sharing'
import { siteRoutes } from './routes/site'
import { trackingRoutes } from './routes/tracking'
import { uploadRoutes } from './routes/uploads'
import { registerRecordTables } from './services/register-scoped'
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
    .route('/records', recordRoutes)
    .route('/uploads', uploadRoutes)
    .route('/files', fileRoutes)
    .route('/episodes', episodeRoutes)
    .route('/drugs', drugRoutes)
    .route('/search', searchRoutes)
    .route('/chat', chatRoutes)
    .route('/', trackingRoutes)
    .route('/', reminderRoutes)
    .route('/', sharingRoutes)
    .route('/', accountRoutes)
    .route('/admin', adminRoutes)
    .route('/public', publicRoutes)
    .route('/site', siteRoutes)
    .route('/feedback', feedbackRoutes)
    .route('/review', reviewRoutes)
}

export function createApp() {
  registerAllJobs()
  registerRecordTables()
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
