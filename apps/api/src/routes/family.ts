import { TransferOwnershipInput, UpdateFamilyInput } from '@jotno/shared/schemas/family'
import { Hono } from 'hono'
import { actorOf, requireAuth, requireFamilyAdmin, requireOwner } from '../authz/guards'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { getFamily, transferOwnership, updateFamily } from '../services/family'
import { listFamilyInvitations } from '../services/invitations'
import { familyUsage } from '../services/usage'

export const familyRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/', async (c) => c.json(await getFamily(actorOf(c))))
  .patch('/', requireFamilyAdmin, v('json', UpdateFamilyInput), async (c) => {
    await updateFamily(actorOf(c), c.req.valid('json'))
    return c.json({ ok: true })
  })
  .post('/transfer', requireOwner, v('json', TransferOwnershipInput), async (c) => {
    await transferOwnership(actorOf(c), c.req.valid('json').memberId)
    return c.json({ ok: true })
  })
  .get('/usage', async (c) => c.json(await familyUsage(actorOf(c))))
  .get('/invitations', requireFamilyAdmin, async (c) =>
    c.json({ invitations: await listFamilyInvitations(actorOf(c)) }),
  )
