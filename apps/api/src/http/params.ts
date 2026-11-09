import { createMiddleware } from 'hono/factory'
import { notFound } from './errors'
import type { AppEnv } from './types'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Malformed ids are treated like unknown ids: 404 (never 500, never 400 that hints existence). */
export const uuidParams = createMiddleware<AppEnv>(async (c, next) => {
  for (const [k, val] of Object.entries(c.req.param() as Record<string, string>)) {
    if ((k === 'id' || k.endsWith('Id')) && !UUID.test(val)) throw notFound()
  }
  await next()
})

export const isUuid = (s: string) => UUID.test(s)
