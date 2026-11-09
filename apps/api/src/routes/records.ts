import {
  ManualRecordInput,
  PharmacyEntryInput,
  RecordListQuery,
  RecordPatchInput,
  VaccinationInput,
} from '@jotno/shared/schemas/records'
import { Hono } from 'hono'
import { actorOf, requireAuth } from '../authz/guards'
import { uuidParams } from '../http/params'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { getRecordDetail, listRecords } from '../services/record-queries'
import {
  createManualRecord,
  createPharmacyEntry,
  createVaccinationRecord,
  deleteRecord,
  patchRecord,
} from '../services/records'

export const recordRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/', v('query', RecordListQuery), async (c) => c.json(await listRecords(actorOf(c), c.req.valid('query'))))
  .post('/manual', v('json', ManualRecordInput), async (c) =>
    c.json({ id: await createManualRecord(actorOf(c), c.req.valid('json')) }, 201),
  )
  .post('/pharmacy', v('json', PharmacyEntryInput), async (c) =>
    c.json({ id: await createPharmacyEntry(actorOf(c), c.req.valid('json')) }, 201),
  )
  .post('/vaccination', v('json', VaccinationInput), async (c) =>
    c.json({ id: await createVaccinationRecord(actorOf(c), c.req.valid('json')) }, 201),
  )
  .get('/:id', uuidParams, async (c) =>
    c.json(await getRecordDetail(actorOf(c), c.req.param('id'), { includeDrafts: c.req.query('draft') === '1' })),
  )
  .patch('/:id', uuidParams, v('json', RecordPatchInput), async (c) => {
    await patchRecord(actorOf(c), c.req.param('id'), c.req.valid('json'))
    return c.json(await getRecordDetail(actorOf(c), c.req.param('id')))
  })
  .delete('/:id', uuidParams, async (c) => {
    await deleteRecord(actorOf(c), c.req.param('id'), { includeDrafts: true })
    return c.json({ ok: true })
  })
