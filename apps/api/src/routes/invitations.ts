import { Hono } from 'hono'
import { actorOf, requireAuth, requireFamilyAdmin } from '../authz/guards'
import type { AppEnv } from '../http/types'
import { acceptInvitation, cancelInvitation, declineInvitation, listMyInvitations } from '../services/invitations'

export const invitationRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/', async (c) => c.json({ invitations: await listMyInvitations(actorOf(c)) }))
  .post('/:id/accept', async (c) => {
    await acceptInvitation(actorOf(c), c.req.param('id'))
    return c.json({ ok: true })
  })
  .post('/:id/decline', async (c) => {
    await declineInvitation(actorOf(c), c.req.param('id'))
    return c.json({ ok: true })
  })
  .delete('/:id', requireFamilyAdmin, async (c) => {
    await cancelInvitation(actorOf(c), c.req.param('id'))
    return c.json({ ok: true })
  })
