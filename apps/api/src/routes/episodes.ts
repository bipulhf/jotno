import { EpisodeInput, EpisodePatchInput, EpisodeRecordsInput } from '@jotno/shared/schemas/records'
import { Hono } from 'hono'
import { actorOf, requireAuth } from '../authz/guards'
import { isUuid, uuidParams } from '../http/params'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import {
  addRecordsToEpisode,
  createEpisode,
  deleteEpisode,
  getEpisode,
  listEpisodes,
  removeRecordFromEpisode,
  updateEpisode,
} from '../services/episodes'

export const episodeRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/', async (c) => {
    const m = c.req.query('member')
    return c.json({ episodes: await listEpisodes(actorOf(c), m && isUuid(m) ? m : undefined) })
  })
  .post('/', v('json', EpisodeInput), async (c) => c.json(await createEpisode(actorOf(c), c.req.valid('json')), 201))
  .get('/:id', uuidParams, async (c) => c.json(await getEpisode(actorOf(c), c.req.param('id'))))
  .patch('/:id', uuidParams, v('json', EpisodePatchInput), async (c) =>
    c.json(await updateEpisode(actorOf(c), c.req.param('id'), c.req.valid('json'))),
  )
  .delete('/:id', uuidParams, async (c) => {
    await deleteEpisode(actorOf(c), c.req.param('id'))
    return c.json({ ok: true })
  })
  .post('/:id/records', uuidParams, v('json', EpisodeRecordsInput), async (c) => {
    await addRecordsToEpisode(actorOf(c), c.req.param('id'), c.req.valid('json').recordIds)
    return c.json({ ok: true })
  })
  .delete('/:id/records/:recordId', uuidParams, async (c) => {
    await removeRecordFromEpisode(actorOf(c), c.req.param('id'), c.req.param('recordId'))
    return c.json({ ok: true })
  })
