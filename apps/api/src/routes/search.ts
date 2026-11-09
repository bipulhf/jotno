import { SearchQuery } from '@jotno/shared/schemas/records'
import { Hono } from 'hono'
import { actorOf, requireAuth } from '../authz/guards'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { searchRecords } from '../services/search'

/** Results mode (01 §6.1): no AI quota. */
export const searchRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/', v('query', SearchQuery), async (c) => c.json(await searchRecords(actorOf(c), c.req.valid('query'))))
