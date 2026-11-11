import { clock } from '@jotno/shared/clock'
import { adminAnalyticsQuerySchema, adminFamilyPlanSchema, adminUserListQuerySchema } from '@jotno/shared/schemas/admin'
import { BugListQuery, BugStatusInput } from '@jotno/shared/schemas/feedback'
import { Hono } from 'hono'
import { z } from 'zod'
import { clientIp } from '../auth/session'
import { actorOf, requireAuth, requirePlatformAdmin } from '../authz/guards'
import { notFound } from '../http/errors'
import { uuidParams } from '../http/params'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { retryJob } from '../jobs/queue'
import { resetPasswordToPhone } from '../services/accounts'
import { aiQuality } from '../services/admin-ai-quality'
import { analytics } from '../services/admin-analytics'
import {
  commitDrugCsv,
  createDrug,
  getSettings,
  listLabTests,
  listPlans,
  listVaccineSchedule,
  mapLabName,
  mergeDrugs,
  previewDrugCsv,
  refreshUnmapped,
  searchDrugs,
  unmappedLabNames,
  updateAiSettings,
  updateDrug,
  updateLabTest,
  updatePlan,
  updateSettings,
  updateVaccineItem,
} from '../services/admin-catalog'
import {
  aiUsageByFamily,
  dashboard,
  failedJobs,
  familyDetail,
  modelPrices,
  paymentQueue,
  searchFamilies,
  setFamilyDisabled,
  setFamilyPlan,
  setModelPrice,
  userOfFamily,
} from '../services/admin-overview'
import { searchUsers, userDetail } from '../services/admin-users'
import { aiSettings } from '../services/ai'
import { approvePayment, rejectPayment } from '../services/billing'
import { listBugReports, setBugStatus } from '../services/feedback'

const limits = z.object({
  members: z.number().int().min(1).max(100),
  ai_uploads_month: z.number().int().min(0).max(100_000),
  ai_questions_month: z.number().int().min(0).max(100_000),
  storage_mb: z.number().int().min(10).max(1_000_000),
  quota_period: z.enum(['month', 'lifetime']).optional(),
})
const drugBody = z.object({
  brandName: z.string().trim().min(1).max(120),
  genericName: z.string().trim().min(1).max(200),
  strength: z.string().trim().max(60).nullable(),
  form: z.string().trim().max(60).nullable(),
  manufacturer: z.string().trim().max(120).nullable(),
  aliases: z.array(z.string().trim().min(1).max(120)).max(30),
  verified: z.boolean(),
})
const csvBody = z.object({ csv: z.string().min(1).max(5_000_000) })

/**
 * Platform admin panel API (01 §14). Platform admins only; nothing here reads records, files,
 * lab results, medicines, chats or shares (a static test checks the imports).
 */
export const adminRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .use(requirePlatformAdmin)
  .get('/dashboard', async (c) => c.json(await dashboard()))
  .get('/families', v('query', z.object({ q: z.string().max(80).default('') })), async (c) =>
    c.json({ families: await searchFamilies(c.req.valid('query').q) }),
  )
  .get('/families/:id', uuidParams, async (c) => c.json(await familyDetail(c.req.param('id'))))
  .put('/families/:id/plan', uuidParams, v('json', adminFamilyPlanSchema), async (c) => {
    const b = c.req.valid('json')
    await setFamilyPlan(c.req.param('id'), b.planCode, b.expiresAt)
    return c.json(await familyDetail(c.req.param('id')))
  })
  .put('/families/:id/disabled', uuidParams, v('json', z.object({ disabled: z.boolean() })), async (c) => {
    await setFamilyDisabled(c.req.param('id'), c.req.valid('json').disabled)
    return c.json(await familyDetail(c.req.param('id')))
  })
  .post('/families/:id/users/:userId/reset-password', uuidParams, async (c) => {
    await userOfFamily(c.req.param('id'), c.req.param('userId'))
    await resetPasswordToPhone(c.req.param('userId'), 'platform_admin', {
      ip: clientIp(c),
      userAgent: c.req.header('user-agent') ?? '',
    })
    return c.json({ ok: true })
  })
  .get('/users', v('query', adminUserListQuerySchema), async (c) => {
    const q = c.req.valid('query')
    return c.json(await searchUsers(q.q, q.page))
  })
  .get('/users/:id', uuidParams, async (c) => c.json(await userDetail(c.req.param('id'))))
  .get('/analytics', v('query', adminAnalyticsQuerySchema), async (c) => c.json(await analytics(c.req.valid('query'))))
  .get('/payments', async (c) => c.json({ payments: await paymentQueue() }))
  .post('/payments/:id/approve', uuidParams, async (c) =>
    c.json(await approvePayment(actorOf(c).userId, c.req.param('id'))),
  )
  .post(
    '/payments/:id/reject',
    uuidParams,
    v('json', z.object({ reason: z.string().trim().min(1).max(300) })),
    async (c) => c.json(await rejectPayment(actorOf(c).userId, c.req.param('id'), c.req.valid('json').reason)),
  )
  .get('/plans', async (c) => c.json({ plans: await listPlans(), settings: await getSettings() }))
  .put(
    '/plans/:code',
    v(
      'json',
      z.object({
        nameEn: z.string().trim().min(1).max(60),
        nameBn: z.string().trim().min(1).max(60),
        limits,
        priceMonth: z.number().min(0).max(1_000_000),
        priceYear: z.number().min(0).max(10_000_000),
        active: z.boolean(),
      }),
    ),
    async (c) => {
      await updatePlan(c.req.param('code'), c.req.valid('json'))
      return c.json({ plans: await listPlans() })
    },
  )
  .put(
    '/settings',
    v(
      'json',
      z.object({
        bkashNumber: z
          .string()
          .trim()
          .regex(/^01[3-9][0-9]{8}$/),
        graceDays: z.number().int().min(0).max(30),
        supportContact: z.string().trim().max(120),
      }),
    ),
    async (c) => {
      await updateSettings(c.req.valid('json'))
      return c.json(await getSettings())
    },
  )
  .get('/ai-settings', async (c) => c.json(await aiSettings()))
  .put(
    '/ai-settings',
    v(
      'json',
      z.object({
        chatModel: z
          .string()
          .trim()
          .regex(/^[a-z0-9][a-z0-9.-]{1,59}$/)
          // users agree to OpenAI only: no other provider's models
          .refine((m) => !m.startsWith('claude'), { message: 'Use an OpenAI model' }),
        chatEffort: z.enum(['low', 'medium', 'high']),
      }),
    ),
    async (c) => {
      await updateAiSettings(c.req.valid('json'))
      return c.json(await aiSettings())
    },
  )
  .get(
    '/drugs',
    v('query', z.object({ q: z.string().max(80).default(''), page: z.coerce.number().int().min(0).default(0) })),
    async (c) => {
      const q = c.req.valid('query')
      return c.json(await searchDrugs(q.q, q.page))
    },
  )
  .post('/drugs', v('json', drugBody), async (c) => c.json(await createDrug(c.req.valid('json')), 201))
  .put('/drugs/:id', uuidParams, v('json', drugBody), async (c) =>
    c.json(await updateDrug(c.req.param('id'), c.req.valid('json'))),
  )
  .post('/drugs/merge', v('json', z.object({ keepId: z.string().uuid(), dropId: z.string().uuid() })), async (c) => {
    const b = c.req.valid('json')
    await mergeDrugs(b.keepId, b.dropId)
    return c.json({ ok: true }, 202)
  })
  .post('/drugs/import/preview', v('json', csvBody), async (c) => c.json(previewDrugCsv(c.req.valid('json').csv)))
  .post('/drugs/import/commit', v('json', csvBody), async (c) => c.json(await commitDrugCsv(c.req.valid('json').csv)))
  .get('/lab-tests', async (c) => c.json({ tests: await listLabTests(), unmapped: await unmappedLabNames() }))
  .put(
    '/lab-tests/:id',
    uuidParams,
    v(
      'json',
      z.object({
        nameEn: z.string().trim().min(1).max(120),
        nameBn: z.string().trim().min(1).max(120),
        aliases: z.array(z.string().max(120)).max(50),
      }),
    ),
    async (c) => {
      await updateLabTest(c.req.param('id'), c.req.valid('json'))
      return c.json({ ok: true })
    },
  )
  .post(
    '/lab-tests/map',
    v('json', z.object({ rawName: z.string().trim().min(1).max(120), testId: z.string().uuid() })),
    async (c) => {
      const b = c.req.valid('json')
      await mapLabName(b.rawName, b.testId)
      return c.json({ ok: true }, 202)
    },
  )
  .post('/lab-tests/refresh-unmapped', async (c) => {
    await refreshUnmapped()
    return c.json({ ok: true }, 202)
  })
  .get('/vaccines', async (c) => c.json({ items: await listVaccineSchedule() }))
  .put(
    '/vaccines/:id',
    uuidParams,
    v(
      'json',
      z.object({
        labelEn: z.string().trim().min(1).max(80),
        labelBn: z.string().trim().min(1).max(80),
        dueAgeDays: z.number().int().min(0).max(36_500),
        notes: z.string().trim().max(300).nullable(),
      }),
    ),
    async (c) => {
      await updateVaccineItem(c.req.param('id'), c.req.valid('json'))
      return c.json({ items: await listVaccineSchedule() })
    },
  )
  .get('/ai-usage', async (c) => c.json({ families: await aiUsageByFamily(), prices: await modelPrices() }))
  .get('/ai-quality', async (c) => c.json(await aiQuality(clock.now())))
  .put(
    '/ai-prices',
    v(
      'json',
      z.object({
        model: z.string().trim().min(1).max(80),
        inputPerMtokUsd: z.number().min(0).max(10_000),
        outputPerMtokUsd: z.number().min(0).max(10_000),
      }),
    ),
    async (c) => {
      await setModelPrice(c.req.valid('json'))
      return c.json({ prices: await modelPrices() })
    },
  )
  .get('/jobs', async (c) => c.json({ jobs: await failedJobs() }))
  .post('/jobs/:id/retry', uuidParams, async (c) => {
    if (!(await retryJob(c.req.param('id')))) throw notFound()
    return c.json({ ok: true })
  })
  .get('/bug-reports', v('query', BugListQuery), async (c) =>
    c.json({ reports: await listBugReports(c.req.valid('query').status) }),
  )
  .put('/bug-reports/:id', uuidParams, v('json', BugStatusInput), async (c) => {
    await setBugStatus(c.req.param('id'), c.req.valid('json').status)
    return c.json({ ok: true })
  })
