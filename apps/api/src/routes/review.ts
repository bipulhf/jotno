import { records } from '@jotno/db/schema/records'
import { ConfirmInput } from '@jotno/shared/schemas/records'
import { and, desc, eq, inArray, type SQL } from 'drizzle-orm'
import { Hono } from 'hono'
import { isFamilyAdmin } from '../authz/actor'
import { actorOf, requireAuth } from '../authz/guards'
import { visibleRecordsWhere } from '../authz/records'
import { uuidParams } from '../http/params'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { summaryQuery, toSummary } from '../services/record-queries'
import { confirmRecord, getReview, retryExtraction, saveFileOnly } from '../services/review'

/** Drafts the actor can act on: processing, ready to check, couldn't read. */
export const reviewRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/inbox', async (c) => {
    const actor = actorOf(c)
    const own = isFamilyAdmin(actor) ? undefined : eq(records.memberId, actor.memberId)
    const where = and(
      visibleRecordsWhere(actor, { includeDrafts: true }),
      inArray(records.status, ['processing', 'needs_review', 'failed']),
      own,
    ) as SQL
    const rows = await summaryQuery(where).orderBy(desc(records.createdAt)).limit(100)
    const items = rows.map(toSummary)
    return c.json({
      items,
      counts: {
        processing: items.filter((i) => i.status === 'processing').length,
        ready: items.filter((i) => i.status === 'needs_review').length,
        failed: items.filter((i) => i.status === 'failed').length,
      },
    })
  })
  .get('/:id', uuidParams, async (c) => c.json(await getReview(actorOf(c), c.req.param('id'))))
  .post('/:id/confirm', uuidParams, v('json', ConfirmInput), async (c) =>
    c.json(await confirmRecord(actorOf(c), c.req.param('id'), c.req.valid('json'))),
  )
  .post('/:id/file-only', uuidParams, async (c) => {
    await saveFileOnly(actorOf(c), c.req.param('id'))
    return c.json({ ok: true })
  })
  .post('/:id/retry', uuidParams, async (c) => {
    await retryExtraction(actorOf(c), c.req.param('id'))
    return c.json({ ok: true })
  })
