import { beforeEach, describe, expect, test } from 'bun:test'
import type { AdminPlan } from '@jotno/shared/types/admin'
import type { ChatThreadDto } from '@jotno/shared/types/chat'
import type { UsageDto } from '@jotno/shared/types/records'
import { Client, errCode, type FamilyBasic, fixture, loginAs, resetAll, runJobs, seed, uploadFiles } from './helpers'

let fam: FamilyBasic
let owner: Client
let admin: Client

/** Free as the owner priced it: a few documents and questions once for life, no monthly reset. */
async function lifetimeFree(docs: number, questions: number) {
  const plans = await admin.get<{ plans: AdminPlan[] }>('/api/v1/admin/plans')
  const free = plans.body.plans.find((p) => p.code === 'free')!
  const { code, ...body } = free
  const r = await admin.put(`/api/v1/admin/plans/${code}`, {
    ...body,
    limits: { ...free.limits, ai_uploads_month: docs, ai_questions_month: questions, quota_period: 'lifetime' },
  })
  expect(r.status).toBe(200)
  const moved = await admin.put(`/api/v1/admin/families/${fam.familyId}/plan`, { planCode: 'free', expiresAt: null })
  expect(moved.status).toBe(200)
}

const page = async () => [{ name: 'rx-printed-01.jpg', bytes: await fixture('rx-printed-01.jpg'), mime: 'image/jpeg' }]
const init = async (n: number) =>
  owner.post('/api/v1/uploads/init', {
    memberId: fam.members.bipul.memberId,
    grouping: 'separate',
    typeHint: null,
    enhanced: true,
    files: Array.from({ length: n }, (_, i) => ({ name: `p${i}.jpg`, size: 1000, mime: 'image/jpeg' })),
  })

beforeEach(async () => {
  await resetAll()
  fam = await seed<FamilyBasic>('family_basic')
  await seed('platform_admin')
  owner = await loginAs('01711000001')
  admin = await loginAs('01999000000')
})

describe('lifetime plan allowances', () => {
  test('documents: counted at upload, read once without a second charge, then uploads stop', async () => {
    await lifetimeFree(2, 5)
    const [id] = await uploadFiles(owner, fam.members.bipul.memberId, await page())
    await runJobs()
    expect((await owner.get<{ status: string }>(`/api/v1/review/${id}`)).body.status).toBe('needs_review')
    const u = (await owner.get<UsageDto>('/api/v1/family/usage')).body
    expect(u).toMatchObject({ quotaPeriod: 'lifetime', aiUploads: 1, aiUploadsLimit: 2, resetsAt: null })
    // two more documents don't fit; nothing is taken
    const tooMany = await init(2)
    expect(tooMany.status).toBe(409)
    expect(errCode(tooMany)).toBe('DOCUMENT_LIMIT')
    expect((await owner.get<UsageDto>('/api/v1/family/usage')).body.aiUploads).toBe(1)
    expect((await init(1)).status).toBe(201)
    expect(errCode(await init(1))).toBe('DOCUMENT_LIMIT')
  })

  test('questions: counted for life, not per month', async () => {
    await lifetimeFree(2, 1)
    const t = (await owner.post<ChatThreadDto>('/api/v1/chat/threads')).body.id
    const ask = () => owner.raw('POST', `/api/v1/chat/threads/${t}/messages`, { text: 'napa' })
    const first = await ask()
    expect(first.status).toBe(200)
    await first.text()
    const second = await ask()
    expect(second.status).toBe(429)
    expect(((await second.json()) as { error: { code: string } }).error.code).toBe('AI_QUESTION_LIMIT')
    const u = (await owner.get<UsageDto>('/api/v1/family/usage')).body
    expect(u).toMatchObject({ quotaPeriod: 'lifetime', aiQuestions: 1, aiQuestionsLimit: 1 })
  })

  test('monthly plans keep monthly counting and file-only uploads past the limit', async () => {
    const u = (await owner.get<UsageDto>('/api/v1/family/usage')).body
    expect(u.quotaPeriod).toBe('month')
    expect(u.resetsAt).not.toBeNull()
    expect((await init(3)).status).toBe(201)
  })
})
