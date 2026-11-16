import { AnswerRatingInput } from '@jotno/shared/schemas/chat'
import type { ChatStreamEvent } from '@jotno/shared/types/chat'
import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
import { z } from 'zod'
import { actorOf, requireAuth } from '../authz/guards'
import { uuidParams } from '../http/params'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import {
  answerQuestion,
  createThread,
  deleteThread,
  getThread,
  listThreads,
  prepareQuestion,
  rateAnswer,
  stopAnswer,
} from '../services/chat'
import { cancelAction, confirmAction } from '../services/chat-actions'
import { chartSeries } from '../services/chat-tools'

const Ask = z.object({
  text: z.string().trim().min(1).max(2000),
  /** Records the user attached to the question. */
  recordIds: z.array(z.string().uuid()).max(5).optional(),
})

/** Chat mode (01 §6.2, 05 §6). Answers stream as server-sent events. */
export const chatRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/threads', async (c) => c.json({ threads: await listThreads(actorOf(c)) }))
  .post('/threads', async (c) => c.json(await createThread(actorOf(c)), 201))
  .get('/threads/:id', uuidParams, async (c) => c.json(await getThread(actorOf(c), c.req.param('id'))))
  .delete('/threads/:id', uuidParams, async (c) => {
    await deleteThread(actorOf(c), c.req.param('id'))
    return c.json({ ok: true })
  })
  .post('/threads/:id/messages', uuidParams, v('json', Ask), async (c) => {
    const actor = actorOf(c)
    const id = c.req.param('id')
    // quota, rate limit and ownership fail as normal JSON errors before the stream opens
    await prepareQuestion(actor, id)
    const { text, recordIds } = c.req.valid('json')
    return streamSSE(c, async (stream) => {
      // a connection that drops (a phone losing signal, the app put in the background) does not end the answer:
      // it is written to the end and saved, and the app picks it up from the thread. Only Stop ends it early.
      const emit = async (e: ChatStreamEvent) => {
        if (!stream.aborted) await stream.writeSSE({ event: e.type, data: JSON.stringify(e) })
      }
      await answerQuestion(actor, id, text, emit, recordIds ?? [])
    })
  })
  .post('/threads/:id/stop', uuidParams, async (c) => c.json(await stopAnswer(actorOf(c), c.req.param('id'))))
  .put('/threads/:id/messages/:messageId/rating', uuidParams, v('json', AnswerRatingInput), async (c) => {
    const p = c.req.param()
    await rateAnswer(actorOf(c), p.id, p.messageId, c.req.valid('json').rating)
    return c.json({ ok: true })
  })
  // things the assistant prepared happen only when the user who asked confirms them
  .post('/actions/:id/confirm', uuidParams, async (c) => c.json(await confirmAction(actorOf(c), c.req.param('id'))))
  .post('/actions/:id/cancel', uuidParams, async (c) => c.json(await cancelAction(actorOf(c), c.req.param('id'))))
  .get(
    '/lab-series',
    v('query', z.object({ member: z.string().uuid(), test: z.string().min(1).max(80) })),
    async (c) => {
      const q = c.req.valid('query')
      return c.json(await chartSeries(actorOf(c), q.member, q.test))
    },
  )
