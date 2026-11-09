import { UploadCompleteInput, UploadInitInput } from '@jotno/shared/schemas/records'
import { Hono } from 'hono'
import { actorOf, requireAuth } from '../authz/guards'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { completeUpload, initUpload } from '../services/uploads'

export const uploadRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .post('/init', v('json', UploadInitInput), async (c) =>
    c.json(await initUpload(actorOf(c), c.req.valid('json')), 201),
  )
  .post('/complete', v('json', UploadCompleteInput), async (c) =>
    c.json(await completeUpload(actorOf(c), c.req.valid('json').recordIds)),
  )
