import { BugReportInput } from '@jotno/shared/schemas/feedback'
import { Hono } from 'hono'
import { actorOf, requireAuth } from '../authz/guards'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { submitBugReport } from '../services/feedback'

/** "Report a problem" from inside the app. Any signed-in person; the platform admin reads them. */
export const feedbackRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .post('/bugs', v('json', BugReportInput), async (c) => {
    const r = await submitBugReport(actorOf(c), c.req.valid('json'), c.req.header('user-agent') ?? '')
    return c.json(r, 201)
  })
