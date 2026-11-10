import { Hono } from 'hono'
import { requireAuth } from '../authz/guards'
import type { AppEnv } from '../http/types'
import { searchDrugs } from '../services/drugs'
import { findOnMedex } from '../services/medex'

export const drugRoutes = new Hono<AppEnv>().use(requireAuth).get('/', async (c) => {
  const q = (c.req.query('q') ?? '').slice(0, 60)
  let found = await searchDrugs(q)
  // nothing in our list: look the name up on MedEx once, then search again
  if (!found.length && q.trim().length >= 4 && (await findOnMedex(q))) found = await searchDrugs(q)
  return c.json({ drugs: found })
})
