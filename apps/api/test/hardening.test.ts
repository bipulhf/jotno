import { beforeEach, describe, expect, test } from 'bun:test'
import { sql } from '../src/db'
import { failStaleUploads } from '../src/jobs/process-upload'
import { claimJobs, enqueue, requeueStuckJobs } from '../src/jobs/queue'
import { isPushServiceUrl } from '../src/services/webpush'
import { Client, errCode, type FamilyBasic, loginAs, resetAll, seed } from './helpers'

beforeEach(async () => {
  await resetAll()
})

describe('push subscriptions', () => {
  test('only browser push services are accepted as endpoints', async () => {
    expect(isPushServiceUrl('https://fcm.googleapis.com/fcm/send/abc')).toBe(true)
    expect(isPushServiceUrl('https://updates.push.services.mozilla.com/wpush/v2/abc')).toBe(true)
    expect(isPushServiceUrl('https://web.push.apple.com/abc')).toBe(true)
    expect(isPushServiceUrl('https://127.0.0.1:8443/x')).toBe(false)
    expect(isPushServiceUrl('http://fcm.googleapis.com/x')).toBe(false)
    expect(isPushServiceUrl('https://fcm.googleapis.com.evil.example/x')).toBe(false)
    expect(isPushServiceUrl('https://fcm.googleapis.com:8443/x')).toBe(false)
    await seed('family_basic')
    const c = await loginAs('01711000001')
    const bad = await c.post('/api/v1/push/subscribe', {
      endpoint: 'https://169.254.169.254/latest/meta-data',
      keys: { p256dh: 'x', auth: 'y' },
    })
    expect(bad.status).toBe(400)
  })

  test("knowing someone's endpoint is not enough to take their subscription", async () => {
    await seed('family_basic')
    const endpoint = 'https://fcm.googleapis.com/fcm/send/shared-endpoint'
    const bipul = await loginAs('01711000001')
    const nusrat = await loginAs('01711000002')
    await bipul.post('/api/v1/push/subscribe', { endpoint, keys: { p256dh: 'bipul-key', auth: 'bipul-auth' } })
    await nusrat.post('/api/v1/push/subscribe', { endpoint, keys: { p256dh: 'other-key', auth: 'other-auth' } })
    const [row] = await sql()<{ phone: string }[]>`
      select u.phone from push_subscriptions s join users u on u.id = s.user_id where s.endpoint = ${endpoint}`
    expect(row?.phone).toBe('+8801711000001')
  })
})

describe('job queue', () => {
  test('a job left running by a dead worker is queued again, or failed when out of attempts', async () => {
    const a = await enqueue('noop', {})
    const b = await enqueue('noop', {}, { maxAttempts: 1 })
    await claimJobs('dead-worker', 5)
    expect(await requeueStuckJobs()).toBe(0)
    await new Client().post('/api/__test/clock', { advanceMs: 11 * 60_000 })
    expect(await requeueStuckJobs()).toBe(2)
    const rows = await sql()<
      { id: string; status: string }[]
    >`select id, status from jobs where id in ${sql()([a, b] as string[])}`
    expect(rows.find((r) => r.id === a)?.status).toBe('queued')
    expect(rows.find((r) => r.id === b)?.status).toBe('failed')
  })
})

describe('uploads', () => {
  test('a document stuck in processing with no job is marked failed and counted in storage', async () => {
    const fam = await seed<FamilyBasic>('family_basic')
    const c = await loginAs('01711000001')
    const init = await c.post<{ records: { recordId: string }[] }>('/api/v1/uploads/init', {
      memberId: fam.members.bipul.memberId,
      files: [{ name: 'a.jpg', mime: 'image/jpeg', size: 5000 }],
      grouping: 'one',
      enhanced: false,
    })
    const recordId = init.body.records[0]?.recordId as string
    expect(recordId).toBeTruthy()
    await sql()`update records set status = 'processing' where id = ${recordId}`
    await new Client().post('/api/__test/clock', { advanceMs: 2 * 3_600_000 })
    expect(await failStaleUploads()).toBe(1)
    const [rec] = await sql()<{ status: string; file_bytes: number }[]>`
      select status, file_bytes from records where id = ${recordId}`
    expect(rec?.status).toBe('failed')
    expect(Number(rec?.file_bytes)).toBe(5000)
    const [f] = await sql()<{ storage_bytes: number }[]>`select storage_bytes from families where id = ${fam.familyId}`
    expect(Number(f?.storage_bytes)).toBeGreaterThanOrEqual(5000)
  })

  test('uploads still on their way count against the storage limit', async () => {
    const fam = await seed<FamilyBasic>('family_basic')
    const c = await loginAs('01711000001')
    await sql()`update plans set limits = limits || '{"storage_mb": 1}'::jsonb`
    const body = {
      memberId: fam.members.bipul.memberId,
      files: [{ name: 'a.jpg', mime: 'image/jpeg', size: 700_000 }],
      grouping: 'one',
      enhanced: false,
    }
    expect((await c.post('/api/v1/uploads/init', body)).status).toBe(201)
    expect(errCode(await c.post('/api/v1/uploads/init', body))).toBe('STORAGE_LIMIT')
  })
})
