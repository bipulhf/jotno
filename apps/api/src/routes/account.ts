import { exportRequestSchema, paymentRequestSchema, typedConfirmSchema } from '@jotno/shared/schemas/billing'
import { Hono } from 'hono'
import { z } from 'zod'
import { actorOf, requireAuth } from '../authz/guards'
import { uuidParams } from '../http/params'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { planOverview, submitPayment } from '../services/billing'
import { exportDownloadUrl, listExports, requestExport } from '../services/exports'
import { deleteAccount, deleteFamily, leaveFamily, removeMember } from '../services/lifecycle'

/** Plan & payments, family lifecycle and data export (01 §3.8–3.9, §12, §13). Auth per route. */
export const accountRoutes = new Hono<AppEnv>()
  .get('/plan', requireAuth, async (c) => c.json(await planOverview(actorOf(c))))
  .post('/plan/payments', requireAuth, v('json', paymentRequestSchema), async (c) =>
    c.json(await submitPayment(actorOf(c), c.req.valid('json')), 201),
  )
  .post('/family/leave', requireAuth, async (c) => {
    await leaveFamily(actorOf(c))
    return c.json({ ok: true })
  })
  .post('/family/delete', requireAuth, v('json', typedConfirmSchema), async (c) => {
    await deleteFamily(actorOf(c), c.req.valid('json').confirm)
    return c.json({ ok: true })
  })
  .post(
    '/members/:id/remove',
    requireAuth,
    uuidParams,
    v('json', z.object({ confirm: z.string().trim().max(120).optional() })),
    async (c) => c.json({ result: await removeMember(actorOf(c), c.req.param('id'), c.req.valid('json').confirm) }),
  )
  .post('/me/delete', requireAuth, v('json', typedConfirmSchema), async (c) => {
    await deleteAccount(actorOf(c), c.req.valid('json').confirm)
    return c.json({ ok: true })
  })
  .get('/exports', requireAuth, async (c) => c.json({ exports: await listExports(actorOf(c)) }))
  .post('/exports', requireAuth, v('json', exportRequestSchema), async (c) =>
    c.json(await requestExport(actorOf(c), c.req.valid('json').scope), 201),
  )
  .get('/exports/:id/download', requireAuth, uuidParams, async (c) => {
    c.header('Cache-Control', 'private, no-store')
    return c.redirect(await exportDownloadUrl(actorOf(c), c.req.param('id')), 302)
  })
