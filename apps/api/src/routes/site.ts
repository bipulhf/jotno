import { ContactInput } from '@jotno/shared/schemas/site'
import { Hono } from 'hono'
import { clientIp } from '../auth/session'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { publicPlans, sendContact } from '../services/site'

/** Public website data: the pricing page's plans and the contact form. No login needed. */
export const siteRoutes = new Hono<AppEnv>()
  .get('/plans', async (c) => {
    c.header('Cache-Control', 'public, max-age=300')
    return c.json({ plans: await publicPlans() })
  })
  .post('/contact', v('json', ContactInput), async (c) => {
    await sendContact(c.req.valid('json'), { ip: clientIp(c) })
    return c.json({ ok: true })
  })
