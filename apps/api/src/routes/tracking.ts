import { isoDateSchema } from '@jotno/shared/schemas/common'
import { Hono } from 'hono'
import { z } from 'zod'
import { actorOf, requireAuth } from '../authz/guards'
import { uuidParams } from '../http/params'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { listDirectory, mergeDirectoryEntries, updateDirectoryEntry } from '../services/directory'
import { comingUp } from '../services/home'
import { labSeries, memberTests } from '../services/labs'
import { memberMedicines, stopMedicine } from '../services/medicines'
import { spendingSummary } from '../services/spending'
import { markDoseGiven, memberVaccines, setEpiTracking } from '../services/vaccines'

const Range = z.object({ from: isoDateSchema.optional(), to: isoDateSchema.optional() })
const csvUuids = z
  .string()
  .optional()
  .transform((s) => (s ? s.split(',').filter((x) => /^[0-9a-f-]{36}$/i.test(x)) : []))
const Kind = z.object({ kind: z.enum(['doctors', 'facilities']) })

/** Health tracking (01 §7): medicines, tests, vaccines, spending, directory, Home "coming up". */
// mounted at the v1 root, so auth is per route (a blanket middleware would turn unknown paths into 401)
export const trackingRoutes = new Hono<AppEnv>()
  .get('/members/:id/medicines', requireAuth, uuidParams, async (c) =>
    c.json(await memberMedicines(actorOf(c), c.req.param('id'))),
  )
  .post('/medicines/:id/stop', requireAuth, uuidParams, async (c) => {
    await stopMedicine(actorOf(c), c.req.param('id'))
    return c.json({ ok: true })
  })
  .get('/members/:id/tests', requireAuth, uuidParams, async (c) =>
    c.json({ tests: await memberTests(actorOf(c), c.req.param('id')) }),
  )
  .get(
    '/members/:id/tests/series',
    requireAuth,
    uuidParams,
    v('query', Range.extend({ key: z.string().min(1).max(120) })),
    async (c) => {
      const q = c.req.valid('query')
      return c.json(await labSeries(actorOf(c), c.req.param('id'), q.key, q.from, q.to))
    },
  )
  .get('/members/:id/vaccines', requireAuth, uuidParams, async (c) =>
    c.json(await memberVaccines(actorOf(c), c.req.param('id'))),
  )
  .put('/members/:id/epi', requireAuth, uuidParams, v('json', z.object({ on: z.boolean() })), async (c) =>
    c.json(await setEpiTracking(actorOf(c), c.req.param('id'), c.req.valid('json').on)),
  )
  .post(
    '/members/:id/vaccines/given',
    requireAuth,
    uuidParams,
    v(
      'json',
      z.object({
        scheduleItemId: z.string().uuid(),
        givenOn: isoDateSchema,
        place: z.string().trim().max(160).nullable().optional(),
      }),
    ),
    async (c) => c.json(await markDoseGiven(actorOf(c), c.req.param('id'), c.req.valid('json')), 201),
  )
  .get('/spending', requireAuth, v('query', Range.extend({ members: csvUuids })), async (c) =>
    c.json(await spendingSummary(actorOf(c), c.req.valid('query'))),
  )
  .get('/directory/:kind', requireAuth, v('param', Kind), async (c) =>
    c.json({ entries: await listDirectory(actorOf(c), c.req.valid('param').kind) }),
  )
  .patch(
    '/directory/:kind/:id',
    requireAuth,
    v('param', Kind.extend({ id: z.string().uuid() })),
    v(
      'json',
      z.object({
        name: z.string().trim().min(1).max(160).optional(),
        specialty: z.string().trim().max(120).nullable().optional(),
      }),
    ),
    async (c) => {
      const p = c.req.valid('param')
      await updateDirectoryEntry(actorOf(c), p.kind, p.id, c.req.valid('json'))
      return c.json({ ok: true })
    },
  )
  .post(
    '/directory/:kind/merge',
    requireAuth,
    v('param', Kind),
    v('json', z.object({ keepId: z.string().uuid(), mergeIds: z.array(z.string().uuid()).min(1).max(20) })),
    async (c) => {
      const b = c.req.valid('json')
      await mergeDirectoryEntries(actorOf(c), c.req.valid('param').kind, b.keepId, b.mergeIds)
      return c.json({ ok: true })
    },
  )
  .get('/home/coming-up', requireAuth, v('query', z.object({ member: z.string().uuid().optional() })), async (c) =>
    c.json(await comingUp(actorOf(c), c.req.valid('query').member)),
  )
