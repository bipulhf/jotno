import { Hono } from 'hono'
import { requireAuth } from '../authz/guards'
import type { AppEnv } from '../http/types'
import { searchDrugs } from '../services/drugs'

export const drugRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/', async (c) => c.json({ drugs: await searchDrugs((c.req.query('q') ?? '').slice(0, 60)) }))
