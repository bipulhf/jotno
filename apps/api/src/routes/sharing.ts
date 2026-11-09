import { createShareSchema, updateEmergencySchema } from '@jotno/shared/schemas/sharing'
import type { Context } from 'hono'
import { Hono } from 'hono'
import { z } from 'zod'
import { actorOf, requireAuth } from '../authz/guards'
import { uuidParams } from '../http/params'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import {
  getCard,
  listCards,
  publicCard,
  publicPhotoKey,
  rotateToken,
  setPublic,
  updateCard,
} from '../services/emergency'
import { createShare, listShares, publicShare, publicShareFileUrl, revokeShare } from '../services/shares'
import { presignGet } from '../storage/s3'

/** Share & emergency (01 §9–10). Signed-in routes check auth per route; `/public/*` needs none. */
export const sharingRoutes = new Hono<AppEnv>()
  .get('/members/:id/shares', requireAuth, uuidParams, async (c) =>
    c.json({ shares: await listShares(actorOf(c), c.req.param('id')) }),
  )
  .post('/shares', requireAuth, v('json', createShareSchema), async (c) =>
    c.json(await createShare(actorOf(c), c.req.valid('json')), 201),
  )
  .post('/shares/:id/revoke', requireAuth, uuidParams, async (c) => {
    await revokeShare(actorOf(c), c.req.param('id'))
    return c.json({ ok: true })
  })
  .get('/emergency/cards', requireAuth, async (c) => c.json({ cards: await listCards(actorOf(c)) }))
  .get('/members/:id/emergency', requireAuth, uuidParams, async (c) =>
    c.json(await getCard(actorOf(c), c.req.param('id'))),
  )
  .patch('/members/:id/emergency', requireAuth, uuidParams, v('json', updateEmergencySchema), async (c) =>
    c.json(await updateCard(actorOf(c), c.req.param('id'), c.req.valid('json'))),
  )
  .put(
    '/members/:id/emergency/public',
    requireAuth,
    uuidParams,
    v('json', z.object({ enabled: z.boolean() })),
    async (c) => c.json(await setPublic(actorOf(c), c.req.param('id'), c.req.valid('json').enabled)),
  )
  .post('/members/:id/emergency/rotate', requireAuth, uuidParams, async (c) =>
    c.json(await rotateToken(actorOf(c), c.req.param('id'))),
  )

/** Headers for the anonymous share/emergency data (03 §10). */
function publicHeaders(c: Context<AppEnv>) {
  c.header('X-Robots-Tag', 'noindex, nofollow')
  c.header('Cache-Control', 'no-store')
  c.header('Referrer-Policy', 'no-referrer')
}

export const publicRoutes = new Hono<AppEnv>()
  .get('/shares/:token', async (c) => {
    publicHeaders(c)
    return c.json(await publicShare(c.req.param('token')))
  })
  .get(
    '/shares/:token/files/:fileId',
    uuidParams,
    v('query', z.object({ variant: z.enum(['preview', 'original']).default('preview') })),
    async (c) => {
      publicHeaders(c)
      const url = await publicShareFileUrl(c.req.param('token'), c.req.param('fileId'), c.req.valid('query').variant)
      return c.redirect(url, 302)
    },
  )
  .get('/emergency/:token', async (c) => {
    publicHeaders(c)
    return c.json(await publicCard(c.req.param('token')))
  })
  .get('/emergency/:token/photo', async (c) => {
    publicHeaders(c)
    return c.redirect(await presignGet(await publicPhotoKey(c.req.param('token')), { expiresIn: 300 }), 302)
  })
