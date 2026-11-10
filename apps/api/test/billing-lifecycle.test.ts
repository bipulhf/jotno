import { beforeEach, describe, expect, test } from 'bun:test'
import type { AdminFamilyDetail, DrugImportPreview } from '@jotno/shared/types/admin'
import type { MeDto } from '@jotno/shared/types/api'
import type { ExportDto, PlanOverviewDto } from '@jotno/shared/types/billing'
import type { RecordSummaryDto } from '@jotno/shared/types/records'
import { strFromU8, unzipSync } from 'fflate'
import { Client, errCode, type FamilyBasic, loginAs, resetAll, runJobs, seed } from './helpers'

let fam: FamilyBasic
let owner: Client
let nusrat: Client
let abbu: Client
let admin: Client
const setClock = (iso: string) => new Client().post('/api/__test/clock', { set: iso })
const sink = async (userId: string | null) =>
  (
    await new Client().get<{ notifications: { payload: { title: string; body: string } }[] }>(
      `/api/__test/notifications?userId=${userId}`,
    )
  ).body.notifications

beforeEach(async () => {
  await resetAll()
  fam = await seed<FamilyBasic>('family_basic')
  await seed('platform_admin')
  owner = await loginAs('01711000001')
  nusrat = await loginAs('01711000002')
  abbu = await loginAs('01711000003')
  admin = await loginAs('01999000000')
})

const pay = (c: Client, trxId: string, period: 'month' | 'year' = 'month') =>
  c.post('/api/v1/plan/payments', { planCode: 'plus', period, trxId, senderPhone: '01711000001', amountBdt: 149 })

describe('plans & bKash payments', () => {
  // family_basic starts on Plus (5 members); these tests start from Free
  beforeEach(async () => {
    await admin.put(`/api/v1/admin/families/${fam.familyId}/plan`, { planCode: 'free', expiresAt: null })
  })

  test('TrxID rules: invalid, members can’t pay, one pending at a time, duplicates rejected', async () => {
    expect(errCode(await pay(owner, 'ABC123'))).toBe('TRXID_INVALID')
    expect((await pay(abbu, 'ABC1234567')).status).toBe(403)
    const ok = await pay(owner, 'abc1234567')
    expect(ok.status).toBe(201)
    expect((ok.body as { trxId: string }).trxId).toBe('ABC1234567')
    expect((await pay(nusrat, 'XYZ1234567')).status).toBe(409)
    const plan = (await owner.get<PlanOverviewDto>('/api/v1/plan')).body
    expect(plan.pending?.trxId).toBe('ABC1234567')
    expect(plan.bkashNumber).toBe('01700000000')
    await seed('second_family')
    const karim = await loginAs('01811000001')
    expect(errCode(await pay(karim, 'ABC1234567'))).toBe('TRXID_DUPLICATE')
  })

  test('approve → Plus until +1 month with a push; renewing early extends from the expiry; reject sends the reason', async () => {
    const p = (await pay(owner, 'ABC1234567')).body as { id: string }
    expect((await owner.post(`/api/v1/admin/payments/${p.id}/approve`)).status).toBe(403)
    const a = await admin.post<{ activeUntil: string }>(`/api/v1/admin/payments/${p.id}/approve`)
    expect(a.body.activeUntil).toBe('2026-12-09T04:00:00.000Z')
    const plan = (await owner.get<PlanOverviewDto>('/api/v1/plan')).body
    expect(plan.plan.code).toBe('plus')
    expect(plan.usage.membersLimit).toBe(15)
    const pushes = await sink(fam.members.bipul.userId)
    expect(pushes.at(-1)?.payload.title).toBe('যত্ন প্লাস চালু হয়েছে')
    expect((await sink(fam.members.nusrat.userId)).length).toBe(1)
    expect((await sink(fam.members.abbu.userId)).length).toBe(0)
    const again = (await pay(owner, 'DEF1234567', 'year')).body as { id: string }
    const b = await admin.post<{ activeUntil: string }>(`/api/v1/admin/payments/${again.id}/approve`)
    expect(b.body.activeUntil).toBe('2027-12-09T04:00:00.000Z')
    const third = (await pay(owner, 'GHI1234567')).body as { id: string }
    await admin.post(`/api/v1/admin/payments/${third.id}/reject`, { reason: 'TrxID পাওয়া যায়নি' })
    const after = (await owner.get<PlanOverviewDto>('/api/v1/plan')).body
    expect(after.pending).toBeNull()
    expect(after.history.find((h) => h.trxId === 'GHI1234567')).toMatchObject({
      status: 'rejected',
      adminNote: 'TrxID পাওয়া যায়নি',
    })
    expect((await sink(fam.members.bipul.userId)).at(-1)?.payload.body).toBe('TrxID পাওয়া যায়নি')
  })

  test('expiry: notices at 7 days and 1 day; Free after the grace days; nothing deleted, adding members blocked', async () => {
    const p = (await pay(owner, 'ABC1234567')).body as { id: string }
    await admin.post(`/api/v1/admin/payments/${p.id}/approve`) // until 2026-12-09 10:00 Dhaka
    for (let i = 0; i < 10; i++)
      await owner.post('/api/v1/members', { kind: 'profile', name: `Kid ${i}`, relation: 'other' })
    const before = (await sink(fam.members.bipul.userId)).length
    await setClock('2026-12-02T11:00:00+06:00')
    await runJobs()
    await runJobs()
    let n = await sink(fam.members.bipul.userId)
    expect(n.length).toBe(before + 1)
    expect(n.at(-1)?.payload.title).toBe('যত্ন প্লাস ৭ দিনের মধ্যে শেষ হচ্ছে')
    await setClock('2026-12-08T11:00:00+06:00')
    await runJobs()
    n = await sink(fam.members.bipul.userId)
    expect(n.at(-1)?.payload.title).toBe('যত্ন প্লাস কাল শেষ হচ্ছে')
    await setClock('2026-12-10T11:00:00+06:00')
    await runJobs()
    owner = await loginAs('01711000001') // a month later the 30-day session has ended
    expect((await owner.get<PlanOverviewDto>('/api/v1/plan')).body).toMatchObject({
      plan: { code: 'plus' },
      inGrace: true,
    })
    await setClock('2026-12-12T11:00:00+06:00')
    await runJobs()
    const plan = (await owner.get<PlanOverviewDto>('/api/v1/plan')).body
    expect(plan.plan.code).toBe('free')
    expect(plan.usage.members).toBe(15)
    expect((await sink(fam.members.bipul.userId)).at(-1)?.payload.title).toBe('যত্ন প্লাস-এর মেয়াদ শেষ')
    expect(errCode(await owner.post('/api/v1/members', { kind: 'profile', name: 'One more', relation: 'other' }))).toBe(
      'MEMBER_LIMIT',
    )
    expect((await owner.get<{ members: unknown[] }>('/api/v1/family')).body.members).toHaveLength(15)
  })
})

describe('leaving, removing, deleting', () => {
  test('leave: Abbu moves to his own family with his records; the old family no longer sees them', async () => {
    const r = await abbu.post<{ id: string }>('/api/v1/records/pharmacy', {
      memberId: fam.members.abbu.memberId,
      recordDate: '2026-11-01',
      medicines: [{ name: 'Napa' }],
    })
    expect(errCode(await owner.post('/api/v1/family/leave'))).toBe('OWNER_CANNOT_LEAVE')
    expect((await abbu.post('/api/v1/family/leave')).status).toBe(200)
    const me = (await abbu.get<MeDto>('/api/v1/me')).body
    expect(me.role).toBe('owner')
    expect(me.notice?.kind).toBe('moved_to_new_family')
    const mine = (await abbu.get<{ items: RecordSummaryDto[] }>('/api/v1/records')).body.items
    expect(mine.map((x) => x.id)).toEqual([r.body.id])
    expect((await owner.get(`/api/v1/records/${r.body.id}`)).status).toBe(404)
  })

  test('remove: a login member keeps their records elsewhere; a profile-only member needs their name typed', async () => {
    expect((await abbu.post(`/api/v1/members/${fam.members.ayaan.memberId}/remove`, { confirm: 'Ayaan' })).status).toBe(
      403,
    )
    expect(errCode(await owner.post(`/api/v1/members/${fam.members.ayaan.memberId}/remove`, { confirm: 'Ayan' }))).toBe(
      'VALIDATION_FAILED',
    )
    const r = await owner.post<{ id: string }>('/api/v1/records/pharmacy', {
      memberId: fam.members.ayaan.memberId,
      recordDate: '2026-11-01',
      medicines: [{ name: 'Napa syrup' }],
    })
    expect(
      (await owner.post(`/api/v1/members/${fam.members.ayaan.memberId}/remove`, { confirm: 'ayaan' })).body,
    ).toEqual({
      result: 'deleted',
    })
    expect((await owner.get(`/api/v1/records/${r.body.id}`)).status).toBe(404)
    expect((await owner.post(`/api/v1/members/${fam.members.abbu.memberId}/remove`, {})).body).toEqual({
      result: 'moved',
    })
    expect((await abbu.get<MeDto>('/api/v1/me')).body.notice?.kind).toBe('removed_from_family')
  })

  test('delete account (typed word; owner must transfer first) and delete family (typed name)', async () => {
    expect(errCode(await abbu.post('/api/v1/me/delete', { confirm: 'delete me' }))).toBe('VALIDATION_FAILED')
    expect((await abbu.post('/api/v1/me/delete', { confirm: 'মুছে ফেলুন' })).status).toBe(200)
    expect((await abbu.get('/api/v1/me')).status).toBe(401)
    expect(
      (await new Client().post('/api/v1/auth/login', { phone: '01711000003', password: 'test-pass-1234' })).status,
    ).toBe(401)
    expect(errCode(await owner.post('/api/v1/me/delete', { confirm: 'DELETE' }))).toBe('OWNER_CANNOT_LEAVE')
    const famName = (await owner.get<{ name: string }>('/api/v1/family')).body.name
    expect((await nusrat.post('/api/v1/family/delete', { confirm: famName })).status).toBe(403)
    expect((await owner.post('/api/v1/family/delete', { confirm: `${famName}x` })).status).toBe(400)
    expect((await owner.post('/api/v1/family/delete', { confirm: famName })).status).toBe(200)
    expect((await nusrat.get('/api/v1/me')).status).toBe(401)
    expect((await owner.get('/api/v1/me')).status).toBe(401)
  })
})

describe('export', () => {
  test('self export: ZIP with index.html, records.json and the member’s files; family export is for admins', async () => {
    await owner.post('/api/v1/records/pharmacy', {
      memberId: fam.members.bipul.memberId,
      recordDate: '2026-11-01',
      medicines: [{ name: 'Napa' }],
    })
    expect((await abbu.post('/api/v1/exports', { scope: 'family' })).status).toBe(403)
    const e = await owner.post<ExportDto>('/api/v1/exports', { scope: 'self' })
    expect(e.status).toBe(201)
    expect((await owner.post('/api/v1/exports', { scope: 'self' })).status).toBe(409)
    await runJobs()
    const list = (await owner.get<{ exports: ExportDto[] }>('/api/v1/exports')).body.exports
    expect(list[0]?.status).toBe('ready')
    const dl = await owner.get(`/api/v1/exports/${e.body.id}/download`)
    expect(dl.status).toBe(302)
    const zip = unzipSync(new Uint8Array(await (await fetch(dl.headers.get('location') as string)).arrayBuffer()))
    expect(Object.keys(zip)).toContain('index.html')
    expect(strFromU8(zip['index.html'] as Uint8Array)).toContain('Napa')
    const json = JSON.parse(strFromU8(zip['records.json'] as Uint8Array)) as Record<string, { records: unknown[] }>
    expect(Object.keys(json)).toEqual(['Bipul'])
    expect(json.Bipul?.records).toHaveLength(1)
    expect((await abbu.get(`/api/v1/exports/${e.body.id}/download`)).status).toBe(404)
    await setClock('2026-11-10T11:00:00+06:00')
    await runJobs()
    expect((await owner.get(`/api/v1/exports/${e.body.id}/download`)).status).toBe(404)
  })
})

describe('platform admin', () => {
  test('families search/detail/plan/disable; CSV preview reports bad rows and commit writes the good ones', async () => {
    const found = await admin.get<{ families: { id: string }[] }>('/api/v1/admin/families?q=1711000003')
    expect(found.body.families.map((f) => f.id)).toEqual([fam.familyId])
    const d = await admin.get<AdminFamilyDetail>(`/api/v1/admin/families/${fam.familyId}`)
    expect(d.body.memberList.map((m) => m.name)).toContain('Abbu')
    expect(JSON.stringify(d.body)).not.toContain('records')
    await admin.put(`/api/v1/admin/families/${fam.familyId}/disabled`, { disabled: true })
    expect((await owner.get('/api/v1/me')).status).toBe(401)
    expect(
      (await new Client().post('/api/v1/auth/login', { phone: '01711000002', password: 'test-pass-1234' })).status,
    ).toBe(403)
    await admin.put(`/api/v1/admin/families/${fam.familyId}/disabled`, { disabled: false })
    const csv = 'brand_name,generic_name,strength\nTestol,Testolamine,10 mg\n,Nogeneric,5 mg\nOkcef,Cefuroxime,250 mg\n'
    const pv = await admin.post<DrugImportPreview>('/api/v1/admin/drugs/import/preview', { csv })
    expect(pv.body.valid).toBe(2)
    expect(pv.body.issues).toEqual([{ line: 3, message: 'brand_name is empty' }])
    const cm = await admin.post<{ inserted: number; skipped: number }>('/api/v1/admin/drugs/import/commit', { csv })
    expect(cm.body).toEqual({ inserted: 2, skipped: 1 })
    const s = await admin.get<{ items: { brandName: string }[] }>('/api/v1/admin/drugs?q=Okcef')
    expect(s.body.items.map((x) => x.brandName)).toEqual(['Okcef'])
  })
})
