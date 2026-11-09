import { testRoutesEnabled } from '@jotno/shared/env'
import { createApp } from './app'
import { env } from './config'
import { logger } from './logger'

const e = env()
const app = createApp()
if (e.NODE_ENV === 'production' && testRoutesEnabled(e)) {
  throw new Error('Refusing to start: test routes enabled in production')
}
const server = Bun.serve({ port: e.API_PORT, fetch: app.fetch, idleTimeout: 120 })
logger().info('api listening', { port: server.port, env: e.NODE_ENV, testRoutes: testRoutesEnabled(e) })
