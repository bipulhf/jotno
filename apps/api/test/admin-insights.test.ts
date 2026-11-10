import { beforeEach, describe, expect, test } from 'bun:test'
import { toLocalDate } from '@jotno/shared/dates'
import type { AdminAnalyticsDto, AdminDashboardDto, AdminUserDetail, AdminUserPage } from '@jotno/shared/types/admin'
import { Client, type FamilyBasic, loginAs, resetAll, seed } from './helpers'

let fam: FamilyBasic
let owner: Client
let admin: Client

/** Words that live only in health data (seeded conditions, allergies, a pharmacy record). */
const MEDICAL = ['Hypertension', 'Diabetes', 'Penicillin', 'Napa', 'Rash']

beforeEach(async () => {
  await resetAll()
  fam = await seed<FamilyBasic>('family_basic')
  await seed('second_family')
  await seed('platform_admin')
  owner = await loginAs('01711000001')
  await loginAs('01711000003')
  admin = await loginAs('01999000000')
  await owner.post('/api/v1/records/pharmacy', {
    memberId: fam.members.ammu.memberId,
    recordDate: '2026-11-01',
    medicines: [{ name: 'Napa' }],
  })
})

describe('admin users', () => {
  test('lists every login account with family, role and plan; search by phone, Bangla digits or family name', async () => {
    const all = await admin.get<AdminUserPage>('/api/v1/admin/users')
    expect(all.status).toBe(200)
    // family_basic: Bipul, Nusrat, Abbu, Ammu (logins; Ayaan is profile-only) + Karim, Mitu + the admin
    expect(all.body.total).toBe(all.body.users.length)
    expect(all.body.users.map((u) => u.name)).toContain('Abdul Karim')
    expect(all.body.users.some((u) => u.isPlatformAdmin)).toBe(true)
    expect(all.body).toMatchObject({ page: 0, pageSize: 25, hasMore: false })

    const abbu = await admin.get<AdminUserPage>('/api/v1/admin/users?q=01711000003')
    expect(abbu.body.users).toHaveLength(1)
    expect(abbu.body.users[0]).toMatchObject({
      name: 'Abdul Karim',
      role: 'member',
      familyId: fam.familyId,
      familyName: 'Hasan family',
      planCode: 'plus',
      disabled: false,
    })
    expect(abbu.body.users[0]?.lastSeenAt).not.toBeNull()

    const bangla = await admin.get<AdminUserPage>(`/api/v1/admin/users?q=${encodeURIComponent('০১৭১১০০০০০৩')}`)
    expect(bangla.body.users.map((u) => u.name)).toEqual(['Abdul Karim'])
    const byFamily = await admin.get<AdminUserPage>('/api/v1/admin/users?q=Uddin')
    expect(byFamily.body.users.length).toBeGreaterThan(0)
    expect(byFamily.body.users.every((u) => u.familyName === 'Uddin family')).toBe(true)
    expect((await admin.get<AdminUserPage>('/api/v1/admin/users?page=1')).body.users).toEqual([])
  })

  test('rejects bad paging and is closed to everyone but platform admins', async () => {
    expect((await admin.get('/api/v1/admin/users?page=-1')).status).toBe(400)
    expect((await admin.get(`/api/v1/admin/users?q=${'x'.repeat(81)}`)).status).toBe(400)
    expect((await owner.get('/api/v1/admin/users')).status).toBe(403)
    expect((await owner.get(`/api/v1/admin/users/${fam.members.bipul.userId}`)).status).toBe(403)
    expect((await new Client().get('/api/v1/admin/users')).status).toBe(401)
    expect((await admin.get('/api/v1/admin/users/not-a-uuid')).status).toBe(404)
    expect((await admin.get('/api/v1/admin/users/00000000-0000-4000-8000-000000000000')).status).toBe(404)
  })

  test('one account: facts, devices and family — no health data', async () => {
    const r = await admin.get<AdminUserDetail>(`/api/v1/admin/users/${fam.members.abbu.userId}`)
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ name: 'Abdul Karim', role: 'member', mustChangePassword: false, pushDevices: 0 })
    expect(r.body.devices.length).toBeGreaterThan(0)
    expect(r.body.family).toMatchObject({ id: fam.familyId, name: 'Hasan family', planCode: 'plus', disabled: false })
    expect(r.body.family?.members).toBeGreaterThan(r.body.family?.logins ?? 0)
    const text = JSON.stringify(r.body)
    for (const word of MEDICAL) expect(text).not.toContain(word)
  })

  test('disabling the family shows on its accounts', async () => {
    await admin.put(`/api/v1/admin/families/${fam.familyId}/disabled`, { disabled: true })
    const r = await admin.get<AdminUserDetail>(`/api/v1/admin/users/${fam.members.bipul.userId}`)
    expect(r.body.disabled).toBe(true)
    expect(r.body.family?.disabled).toBe(true)
    expect(r.body.devices).toEqual([])
  })
})

describe('admin analytics', () => {
  test('signups, activity, plans, revenue, AI, storage, push and jobs — all aggregates', async () => {
    const pay = await owner.post<{ id: string }>('/api/v1/plan/payments', {
      planCode: 'plus',
      period: 'month',
      trxId: 'ABC1234567',
      senderPhone: '01711000001',
      amountBdt: 149,
    })
    await admin.post(`/api/v1/admin/payments/${pay.body.id}/approve`)
    const r = await admin.get<AdminAnalyticsDto>('/api/v1/admin/analytics?days=7&months=3')
    expect(r.status).toBe(200)
    const a = r.body
    expect(a.range).toEqual({ days: 7, months: 3 })
    expect(a.signups.daily).toHaveLength(7)
    expect(a.signups.monthly).toHaveLength(3)
    // days run up to the (test) clock's Dhaka date; seeded rows carry the database's own timestamps
    const today = toLocalDate(new Date(a.generatedAt))
    expect(a.signups.daily.map((d) => d.date)).toEqual([
      '2026-11-03',
      '2026-11-04',
      '2026-11-05',
      '2026-11-06',
      '2026-11-07',
      '2026-11-08',
      today,
    ])
    expect(a.signups.monthly.map((m) => m.month)).toEqual(['2026-09', '2026-10', '2026-11'])
    expect(a.totals.families).toBe(3) // Hasan, Uddin and the admin's own
    expect(a.totals.profileOnly).toBeGreaterThan(0)
    expect(a.totals.platformAdmins).toBe(1)
    expect(a.active.dau).toBe(3)
    expect(a.active.mau).toBe(3)
    expect(a.active.recency.find((b) => b.bucket === 'today')?.users).toBe(3)
    expect(a.active.recency.reduce((s, b) => s + b.users, 0)).toBe(a.totals.users)
    expect(a.plans.byPlan.find((p) => p.planCode === 'plus')?.families).toBe(1)
    expect(a.plans.paying).toBe(1)
    expect(a.revenue.monthly.at(-1)).toMatchObject({ amountBdt: 149, payments: 1, families: 1 })
    expect(a.revenue.pending).toEqual({ count: 0, amountBdt: 0 })
    expect(a.ai.monthly).toHaveLength(3)
    expect(a.storage.totalBytes).toBeGreaterThanOrEqual(0)
    expect(a.push).toEqual({ users: 0, devices: 0, failing: 0 })
    expect(a.jobs.failed).toBe(0)
    const text = JSON.stringify(a)
    for (const word of MEDICAL) expect(text).not.toContain(word)
  })

  test('plans ending within 30 days are listed soonest first', async () => {
    const clockNow = (await admin.get<AdminAnalyticsDto>('/api/v1/admin/analytics')).body.generatedAt
    const until = new Date(Date.parse(clockNow) + 10 * 86_400_000).toISOString()
    await admin.put(`/api/v1/admin/families/${fam.familyId}/plan`, { planCode: 'plus', expiresAt: until })
    const a = (await admin.get<AdminAnalyticsDto>('/api/v1/admin/analytics')).body
    expect(a.range).toEqual({ days: 90, months: 12 })
    expect(a.signups.daily).toHaveLength(90)
    expect(a.plans.expiring).toEqual([
      { familyId: fam.familyId, name: 'Hasan family', planCode: 'plus', expiresAt: until },
    ])
  })

  test('validates the range and is closed to everyone but platform admins', async () => {
    expect((await admin.get('/api/v1/admin/analytics?days=1')).status).toBe(400)
    expect((await admin.get('/api/v1/admin/analytics?months=99')).status).toBe(400)
    expect((await owner.get('/api/v1/admin/analytics')).status).toBe(403)
  })

  test('the dashboard carries trend lines', async () => {
    const d = (await admin.get<AdminDashboardDto>('/api/v1/admin/dashboard')).body
    expect(d.trends.signupsDaily).toHaveLength(14)
    expect(d.trends.questionsMonthly).toHaveLength(6)
    expect(d.trends.revenueMonthly).toHaveLength(6)
    expect(d.trends.payingFamilies).toBe(1)
    expect(d.active7d).toBe(3)
  })
})
