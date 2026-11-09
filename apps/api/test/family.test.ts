import { beforeEach, describe, expect, test } from 'bun:test'
import type { FamilyDto, InvitationDto, MemberDto } from '@jotno/shared/types/api'
import { Client, errCode, type FamilyBasic, loginAs, resetAll, type SecondFamily, seed } from './helpers'

let fam: FamilyBasic
beforeEach(async () => {
  await resetAll()
  fam = await seed<FamilyBasic>('family_basic')
})

describe('family overview', () => {
  test('every member sees the family; phones only for admins and self', async () => {
    const abbu = await loginAs('01711000003')
    const r = await abbu.get<FamilyDto>('/api/v1/family')
    expect(r.status).toBe(200)
    expect(r.body.members.map((m) => m.name)).toEqual(['Bipul', 'Nusrat', 'Abbu', 'Ammu', 'Ayaan'])
    expect(r.body.members.find((m) => m.name === 'Bipul')?.phone).toBeNull()
    expect(r.body.members.find((m) => m.name === 'Abbu')?.phone).toBe('+8801711000003')
    const bipul = await loginAs('01711000001')
    const r2 = await bipul.get<FamilyDto>('/api/v1/family')
    expect(r2.body.members.find((m) => m.name === 'Nusrat')?.phone).toBe('+8801711000002')
    expect(r2.body.planCode).toBe('plus')
  })
  test('only admins rename the family / edit reminder slots', async () => {
    const abbu = await loginAs('01711000003')
    expect((await abbu.patch('/api/v1/family', { name: 'X' })).status).toBe(403)
    const n = await loginAs('01711000002')
    expect(
      (
        await n.patch('/api/v1/family', {
          name: 'Hasan family ✨',
          reminderSlots: { morning: '07:30', noon: '13:00', evening: '18:00', night: '22:00' },
        })
      ).status,
    ).toBe(200)
    const r = await n.get<FamilyDto>('/api/v1/family')
    expect(r.body.name).toBe('Hasan family ✨')
    expect(r.body.reminderSlots.morning).toBe('07:30')
  })
})

describe('members', () => {
  test('add profile member gets next colour; members cannot add', async () => {
    const abbu = await loginAs('01711000003')
    expect((await abbu.post('/api/v1/members', { kind: 'profile', name: 'Mina', relation: 'daughter' })).status).toBe(
      403,
    )
    const b = await loginAs('01711000001')
    const r = await b.post<{ kind: string; member: MemberDto }>('/api/v1/members', {
      kind: 'profile',
      name: 'Mina',
      relation: 'daughter',
      approxAge: 6,
      sex: 'female',
    })
    expect(r.status).toBe(201)
    expect(r.body.member.colorIndex).toBe(5)
    expect(r.body.member.hasLogin).toBe(false)
    expect(r.body.member.approxBirthYear).toBe(2020)
  })
  test('upgrade a profile member to a login', async () => {
    const b = await loginAs('01711000001')
    const r = await b.post<{ member: MemberDto; tempPassword: string }>(
      `/api/v1/members/${fam.members.ayaan.memberId}/upgrade`,
      { phone: '01711000009' },
    )
    expect(r.status).toBe(200)
    expect(r.body.member.hasLogin).toBe(true)
    expect(r.body.member.role).toBe('member')
    const login = await new Client().post<{ mustChangePassword: boolean }>('/api/v1/auth/login', {
      phone: '01711000009',
      password: '01711000009',
    })
    expect(login.body.mustChangePassword).toBe(true)
    expect(
      errCode(await b.post(`/api/v1/members/${fam.members.ammu.memberId}/upgrade`, { phone: '01711000002' })),
    ).toBe('PHONE_TAKEN')
  })
  test('profile editing: admins edit anyone; members only themselves', async () => {
    const abbu = await loginAs('01711000003')
    expect((await abbu.patch(`/api/v1/members/${fam.members.ammu.memberId}`, { bloodGroup: 'A+' })).status).toBe(403)
    const self = await abbu.patch<MemberDto>(`/api/v1/members/${fam.members.abbu.memberId}`, {
      heightCm: 170,
      weightKg: 72.5,
      bloodGroup: 'B+',
    })
    expect(self.body).toMatchObject({ heightCm: 170, weightKg: 72.5, bloodGroup: 'B+', bodyUpdatedAt: '2026-11-09' })
    const n = await loginAs('01711000002')
    const r = await n.patch<MemberDto>(`/api/v1/members/${fam.members.ammu.memberId}`, {
      allergies: [
        { name: 'Penicillin', severity: 'severe' },
        { name: 'Sulfa', severity: 'mild', reaction: 'itching' },
      ],
      conditions: [{ name: 'Diabetes', sinceYear: 2018 }],
    })
    expect(r.body.allergies).toHaveLength(2)
    expect(r.body.allergies[1]).toMatchObject({ name: 'Sulfa', reaction: 'itching', severity: 'mild' })
  })
  test('other family ids and malformed ids → 404', async () => {
    const second = await seed<SecondFamily>('second_family')
    const b = await loginAs('01711000001')
    expect((await b.get(`/api/v1/members/${second.members.mitu.memberId}`)).status).toBe(404)
    expect((await b.patch(`/api/v1/members/${second.members.mitu.memberId}`, { name: 'x' })).status).toBe(404)
    expect((await b.get('/api/v1/members/not-a-uuid')).status).toBe(404)
  })
  test('member limit per plan (free = 4)', async () => {
    const solo = await seed<{ members: { sumi: { phone: string } } }>('solo_user')
    const s = await loginAs('01911000001')
    for (const name of ['A', 'B', 'C'])
      expect((await s.post('/api/v1/members', { kind: 'profile', name, relation: 'other' })).status).toBe(201)
    const over = await s.post('/api/v1/members', { kind: 'profile', name: 'D', relation: 'other' })
    expect(over.status).toBe(409)
    expect(errCode(over)).toBe('MEMBER_LIMIT')
    expect(solo.members.sumi.phone).toBe('+8801911000001')
  })
  test('photo upload validates bytes; served via redirect', async () => {
    const b = await loginAs('01711000001')
    const html = await b.raw('PUT', `/api/v1/members/${fam.members.ammu.memberId}/photo`, undefined, {
      'content-type': 'image/jpeg',
    })
    expect(html.status).toBe(400)
    const png = await Bun.file(`${import.meta.dir}/../../web/public/icons/favicon-32.png`).arrayBuffer()
    const res = await new Client().raw('GET', '/') // ensure app is warm
    void res
    const put = await fetchWithClient(
      b,
      'PUT',
      `/api/v1/members/${fam.members.ammu.memberId}/photo`,
      new Uint8Array(png),
    )
    expect(put.status).toBe(200)
    const m = (await put.json()) as MemberDto
    expect(m.photoUrl).toContain(`/api/v1/members/${fam.members.ammu.memberId}/photo`)
    const get = await b.raw('GET', `/api/v1/members/${fam.members.ammu.memberId}/photo`)
    expect(get.status).toBe(302)
    expect(get.headers.get('location')).toContain('X-Amz-Signature')
  })
})

async function fetchWithClient(c: Client, method: string, path: string, body: Uint8Array) {
  const { getApp, ORIGIN } = await import('./helpers')
  return getApp().fetch(
    new Request(`http://localhost${path}`, {
      method,
      body: new Blob([body as BlobPart]),
      headers: {
        cookie: [...c.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; '),
        'x-jotno': '1',
        origin: ORIGIN,
        'content-type': 'image/png',
      },
    }),
  )
}

describe('roles & ownership', () => {
  test('owner promotes/demotes; admins cannot', async () => {
    const n = await loginAs('01711000002')
    expect((await n.post(`/api/v1/members/${fam.members.abbu.memberId}/role`, { role: 'admin' })).status).toBe(403)
    const b = await loginAs('01711000001')
    expect((await b.post(`/api/v1/members/${fam.members.abbu.memberId}/role`, { role: 'admin' })).status).toBe(200)
    const abbu = await loginAs('01711000003')
    expect((await abbu.post('/api/v1/members', { kind: 'profile', name: 'Z', relation: 'other' })).status).toBe(201)
    await b.post(`/api/v1/members/${fam.members.abbu.memberId}/role`, { role: 'member' })
    expect((await abbu.post('/api/v1/members', { kind: 'profile', name: 'Y', relation: 'other' })).status).toBe(403)
    expect((await b.post(`/api/v1/members/${fam.members.ammu.memberId}/role`, { role: 'admin' })).status).toBe(409)
  })
  test('transfer ownership to another admin only', async () => {
    const b = await loginAs('01711000001')
    expect((await b.post('/api/v1/family/transfer', { memberId: fam.members.abbu.memberId })).status).toBe(409)
    expect((await b.post('/api/v1/family/transfer', { memberId: fam.members.nusrat.memberId })).status).toBe(200)
    const me = await b.get<{ role: string }>('/api/v1/me')
    expect(me.body.role).toBe('admin')
    const n = await loginAs('01711000002')
    expect((await n.get<{ role: string }>('/api/v1/me')).body.role).toBe('owner')
  })
})

describe('invitations', () => {
  test('existing solo user is invited; accepting moves them in; old family removed', async () => {
    await seed('solo_user')
    const b = await loginAs('01711000001')
    const r = await b.post<{ kind: string; invitation: InvitationDto }>('/api/v1/members', {
      kind: 'login',
      name: 'Sumi',
      relation: 'sister',
      phone: '01911000001',
    })
    expect(r.body.kind).toBe('invited')
    const again = await b.post<{ kind: string; invitation: InvitationDto }>('/api/v1/members', {
      kind: 'login',
      name: 'Sumi',
      relation: 'sister',
      phone: '01911000001',
    })
    expect(again.body.invitation.id).toBe(r.body.invitation.id)
    expect((await b.get<{ invitations: InvitationDto[] }>('/api/v1/family/invitations')).body.invitations).toHaveLength(
      1,
    )
    const sumi = await loginAs('01911000001')
    const mine = await sumi.get<{ invitations: InvitationDto[] }>('/api/v1/invitations')
    expect(mine.body.invitations[0]).toMatchObject({
      familyName: 'Hasan family',
      invitedByName: 'Bipul Hasan',
      relation: 'sister',
    })
    const oldFamily = (await sumi.get<{ family: { id: string } }>('/api/v1/me')).body.family.id
    expect((await sumi.post(`/api/v1/invitations/${r.body.invitation.id}/accept`)).status).toBe(200)
    const me = await sumi.get<{ family: { id: string }; role: string }>('/api/v1/me')
    expect(me.body.family.id).toBe(fam.familyId)
    expect(me.body.role).toBe('member')
    expect(oldFamily).not.toBe(fam.familyId)
    const famView = await b.get<FamilyDto>('/api/v1/family')
    expect(famView.body.members.find((m) => m.name === 'Sumi')?.relation).toBe('sister')
  })
  test('user whose family has others → ALREADY_IN_FAMILY', async () => {
    await seed('second_family')
    const b = await loginAs('01711000001')
    const r = await b.post('/api/v1/members', {
      kind: 'login',
      name: 'Karim',
      relation: 'brother',
      phone: '01811000001',
    })
    expect(r.status).toBe(409)
    expect(errCode(r)).toBe('ALREADY_IN_FAMILY')
  })
  test('decline, cancel and expiry after 7 days', async () => {
    await seed('solo_user')
    const b = await loginAs('01711000001')
    const r = await b.post<{ invitation: InvitationDto }>('/api/v1/members', {
      kind: 'login',
      name: 'Sumi',
      relation: 'sister',
      phone: '01911000001',
    })
    const sumi = await loginAs('01911000001')
    expect((await sumi.post(`/api/v1/invitations/${r.body.invitation.id}/decline`)).status).toBe(200)
    expect((await sumi.get<{ invitations: InvitationDto[] }>('/api/v1/invitations')).body.invitations).toHaveLength(0)
    const r2 = await b.post<{ invitation: InvitationDto }>('/api/v1/members', {
      kind: 'login',
      name: 'Sumi',
      relation: 'sister',
      phone: '01911000001',
    })
    expect((await b.delete(`/api/v1/invitations/${r2.body.invitation.id}`)).status).toBe(200)
    const r3 = await b.post<{ invitation: InvitationDto }>('/api/v1/members', {
      kind: 'login',
      name: 'Sumi',
      relation: 'sister',
      phone: '01911000001',
    })
    await new Client().post('/api/__test/clock', { advanceMs: 7 * 86_400_000 + 60_000 })
    const late = await sumi.post(`/api/v1/invitations/${r3.body.invitation.id}/accept`)
    expect(errCode(late)).toBe('TOKEN_EXPIRED')
    // other user can't act on someone else's invitation
    expect((await b.post(`/api/v1/invitations/${r3.body.invitation.id}/accept`)).status).toBe(404)
  })
})
