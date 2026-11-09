import { beforeEach, describe, expect, test } from 'bun:test'
import type { UsageDto } from '@jotno/shared/types/records'
import type { CreatedShareDto, EmergencyCardDto, PublicShareDto, ShareDto } from '@jotno/shared/types/sharing'
import { Client, errCode, type FamilyBasic, fixture, loginAs, resetAll, runJobs, seed, uploadFiles } from './helpers'

let fam: FamilyBasic
let owner: Client
let abbu: Client
const anon = () => new Client()
const setClock = (iso: string) => new Client().post('/api/__test/clock', { set: iso })
const tokenOf = (url: string) => url.split('/s/')[1] as string

beforeEach(async () => {
  await resetAll()
  fam = await seed<FamilyBasic>('family_basic')
  owner = await loginAs('01711000001')
  abbu = await loginAs('01711000003')
})

/** A confirmed lab report with a page, and a prescription, for Abbu. */
async function abbuRecords() {
  const [lab] = await uploadFiles(owner, fam.members.abbu.memberId, [
    { name: 'page-a.jpg', bytes: await fixture('page-a.jpg'), mime: 'image/jpeg' },
  ])
  await runJobs()
  await owner.post(`/api/v1/review/${lab}/confirm`, {
    type: 'test_report',
    recordDate: '2026-10-01',
    details: {
      tests: [
        { rawName: 'HbA1c', valueText: '8.1', valueNumber: 8.1, unit: '%', refLow: 4, refHigh: 5.6 },
        { rawName: 'Creatinine', valueText: '0.9', valueNumber: 0.9, unit: 'mg/dL', refLow: 0.6, refHigh: 1.2 },
      ],
    },
  })
  const rx = await owner.post<{ id: string }>('/api/v1/records/manual', {
    memberId: fam.members.abbu.memberId,
    type: 'prescription',
    recordDate: '2026-10-05',
    details: {
      doctorName: 'Dr. Rahman',
      doctorSpecialty: 'Medicine',
      diagnoses: ['Type 2 diabetes'],
      medicines: [
        { rawText: 'Tab. Comet 500 mg', brand: 'Comet', strength: '500 mg', dosePattern: '1+0+1', isContinuing: true },
      ],
    },
  })
  return { lab: lab as string, rx: rx.body.id }
}

describe('share with a doctor', () => {
  test('summary + 24 h → public page with summary, records, files; counts views; expires', async () => {
    const { lab, rx } = await abbuRecords()
    const made = await owner.post<CreatedShareDto>('/api/v1/shares', {
      memberId: fam.members.abbu.memberId,
      recordIds: [lab, rx],
      includeSummary: true,
      expiresIn: '24h',
    })
    expect(made.status).toBe(201)
    expect(made.body.token).toHaveLength(22)
    expect(made.body.share).toMatchObject({ recordCount: 2, summaryStatus: 'pending', status: 'active' })
    expect((await owner.get<UsageDto>('/api/v1/family/usage')).body.aiQuestions).toBe(1)
    await runJobs()
    const token = tokenOf(made.body.url)
    const pub = await anon().get<PublicShareDto>(`/api/v1/public/shares/${token}`)
    expect(pub.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(pub.headers.get('cache-control')).toBe('no-store')
    if (pub.body.status !== 'active') throw new Error('expected active')
    expect(pub.body.memberName).toBe('Abbu')
    expect(pub.body.sharedBy).toBe('Bipul')
    expect(pub.body.summaryStatus).toBe('ready')
    expect(pub.body.summaryMd).toContain('## Current medicines')
    expect(pub.body.summaryMd).toContain('HbA1c 8.1 %')
    expect(pub.body.summaryMd).toContain('Type 2 diabetes')
    expect(pub.body.summaryMd).not.toContain('Creatinine')
    expect(pub.body.records.map((r) => r.id)).toEqual([rx, lab])
    expect(pub.body.records[0]?.lines).toContain('Comet 500 mg — 1+0+1 — continue')
    expect(pub.body.records[1]?.lines[0]).toBe('HbA1c: 8.1 % (H) · ref 4–5.6')
    const fileId = pub.body.records[1]?.files[0]?.id as string
    const file = await anon().get(`/api/v1/public/shares/${token}/files/${fileId}`)
    expect(file.status).toBe(302)
    expect(file.headers.get('location')).toContain('X-Amz-Expires=300')
    // a file of another record is not reachable through this share
    const other = await anon().get(`/api/v1/public/shares/${token}/files/00000000-0000-4000-8000-000000000000`)
    expect(other.status).toBe(404)
    const list = await owner.get<{ shares: ShareDto[] }>(`/api/v1/members/${fam.members.abbu.memberId}/shares`)
    expect(list.body.shares[0]).toMatchObject({ viewCount: 1, createdByName: 'Bipul' })
    await setClock('2026-11-10T11:00:00+06:00')
    expect((await anon().get<PublicShareDto>(`/api/v1/public/shares/${token}`)).body).toEqual({ status: 'expired' })
    expect((await anon().get(`/api/v1/public/shares/${token}/files/${fileId}`)).status).toBe(404)
    const after = await owner.get<{ shares: ShareDto[] }>(`/api/v1/members/${fam.members.abbu.memberId}/shares`)
    expect(after.body.shares[0]?.status).toBe('expired')
  })

  test('revoke works at once; only the creator or an admin may revoke; plain members cannot share others', async () => {
    const { rx } = await abbuRecords()
    const made = await owner.post<CreatedShareDto>('/api/v1/shares', {
      memberId: fam.members.abbu.memberId,
      recordIds: [rx],
      includeSummary: false,
      expiresIn: '1h',
    })
    expect((await abbu.post(`/api/v1/shares/${made.body.share.id}/revoke`)).status).toBe(403)
    expect((await owner.post(`/api/v1/shares/${made.body.share.id}/revoke`)).status).toBe(200)
    expect((await anon().get<PublicShareDto>(`/api/v1/public/shares/${made.body.token}`)).body.status).toBe('expired')
    expect(
      (
        await abbu.post('/api/v1/shares', {
          memberId: fam.members.nusrat.memberId,
          recordIds: [rx],
          includeSummary: false,
          expiresIn: '1h',
        })
      ).status,
    ).toBe(403)
  })

  test("records of another member, private records and unknown ids can't be shared", async () => {
    const { rx } = await abbuRecords()
    const priv = await abbu.post<{ id: string }>('/api/v1/records/manual', {
      memberId: fam.members.abbu.memberId,
      type: 'other',
      recordDate: '2026-10-01',
      details: { summary: 'Private note' },
    })
    await abbu.patch(`/api/v1/records/${priv.body.id}`, { visibility: 'private' })
    const share = (recordIds: string[], memberId = fam.members.abbu.memberId) =>
      owner.post('/api/v1/shares', { memberId, recordIds, includeSummary: false, expiresIn: '7d' })
    expect((await share([rx], fam.members.ammu.memberId)).status).toBe(404)
    expect((await share([rx, priv.body.id])).status).toBe(404)
    expect((await share(['00000000-0000-4000-8000-000000000000'])).status).toBe(404)
    // Abbu can share his own private record
    const own = await abbu.post<CreatedShareDto>('/api/v1/shares', {
      memberId: fam.members.abbu.memberId,
      recordIds: [priv.body.id],
      includeSummary: false,
      expiresIn: '7d',
    })
    expect(own.status).toBe(201)
    const pub = await anon().get<PublicShareDto>(`/api/v1/public/shares/${own.body.token}`)
    expect(pub.body.status === 'active' && pub.body.records.length).toBe(1)
  })

  test('a failed summary refunds the AI question; summary needs quota', async () => {
    await owner.patch(`/api/v1/members/${fam.members.abbu.memberId}`, { name: 'fail-Abbu' })
    const { rx } = await abbuRecords()
    const made = await owner.post<CreatedShareDto>('/api/v1/shares', {
      memberId: fam.members.abbu.memberId,
      recordIds: [rx],
      includeSummary: true,
      expiresIn: '24h',
    })
    await runJobs()
    const pub = await anon().get<PublicShareDto>(`/api/v1/public/shares/${made.body.token}`)
    expect(pub.body.status === 'active' && pub.body.summaryStatus).toBe('failed')
    expect((await owner.get<UsageDto>('/api/v1/family/usage')).body.aiQuestions).toBe(0)
    await seed('quota_almost_full')
    const body = { memberId: fam.members.abbu.memberId, recordIds: [rx], includeSummary: true, expiresIn: '24h' }
    expect((await owner.post('/api/v1/shares', body)).status).toBe(201)
    const r = await owner.post('/api/v1/shares', body)
    expect(r.status).toBe(429)
    expect(errCode(r)).toBe('AI_QUESTION_LIMIT')
    // without a summary there is no quota
    expect((await owner.post('/api/v1/shares', { ...body, includeSummary: false })).status).toBe(201)
  })
})

describe('emergency card', () => {
  test('edit, public toggle, public page, rotate invalidates the old link', async () => {
    await abbuRecords()
    const card = await owner.get<EmergencyCardDto>(`/api/v1/members/${fam.members.abbu.memberId}/emergency`)
    expect(card.body).toMatchObject({ name: 'Abbu', publicEnabled: false, publicUrl: null, canEdit: true })
    expect(card.body.medicines).toEqual(['Comet 500 mg · 1+0+1'])
    const bad = await owner.patch(`/api/v1/members/${fam.members.abbu.memberId}/emergency`, {
      contacts: [{ name: 'Bipul', relation: 'Son', phone: 'call me' }],
    })
    expect(errCode(bad)).toBe('PHONE_INVALID')
    const ed = await owner.patch<EmergencyCardDto>(`/api/v1/members/${fam.members.abbu.memberId}/emergency`, {
      contacts: [{ name: 'Bipul', relation: 'Son', phone: '০১৭১১০০০০০১' }],
      note: 'Has pacemaker',
    })
    expect(ed.body.contacts[0]?.phone).toBe('01711000001')
    const on = await owner.put<EmergencyCardDto>(`/api/v1/members/${fam.members.abbu.memberId}/emergency/public`, {
      enabled: true,
    })
    const token = on.body.publicUrl?.split('/e/')[1] as string
    expect(token).toHaveLength(22)
    const pub = await anon().get<Record<string, unknown>>(`/api/v1/public/emergency/${token}`)
    expect(pub.status).toBe(200)
    expect(pub.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(pub.body).toMatchObject({ name: 'Abbu', note: 'Has pacemaker', medicines: ['Comet 500 mg · 1+0+1'] })
    expect(Object.keys(pub.body).sort()).toEqual(
      [
        'age',
        'allergies',
        'bloodGroup',
        'conditions',
        'contacts',
        'medicines',
        'name',
        'note',
        'photoUrl',
        'sex',
        'updatedAt',
      ].sort(),
    )
    const rot = await owner.post<EmergencyCardDto>(`/api/v1/members/${fam.members.abbu.memberId}/emergency/rotate`)
    expect(rot.body.publicUrl).not.toContain(token)
    expect((await anon().get(`/api/v1/public/emergency/${token}`)).status).toBe(404)
    await owner.put(`/api/v1/members/${fam.members.abbu.memberId}/emergency/public`, { enabled: false })
    const newToken = rot.body.publicUrl?.split('/e/')[1] as string
    expect((await anon().get(`/api/v1/public/emergency/${newToken}`)).status).toBe(404)
    // turning it back on keeps the same QR
    const again = await owner.put<EmergencyCardDto>(`/api/v1/members/${fam.members.abbu.memberId}/emergency/public`, {
      enabled: true,
    })
    expect(again.body.publicUrl).toContain(newToken)
  })

  test('medicines override; the list for offline has every member; private medicines stay off the public card', async () => {
    const priv = await abbu.post<{ id: string }>('/api/v1/records/manual', {
      memberId: fam.members.abbu.memberId,
      type: 'prescription',
      recordDate: '2026-11-01',
      details: { medicines: [{ rawText: 'Tab. Secret 10 mg', dosePattern: '1+0+0', isContinuing: true }] },
    })
    await abbu.patch(`/api/v1/records/${priv.body.id}`, { visibility: 'private' })
    const mine = await abbu.put<EmergencyCardDto>(`/api/v1/members/${fam.members.abbu.memberId}/emergency/public`, {
      enabled: true,
    })
    expect(mine.body.medicines).toEqual(['Tab. Secret 10 mg · 1+0+0'])
    const token = mine.body.publicUrl?.split('/e/')[1] as string
    expect((await anon().get<{ medicines: string[] }>(`/api/v1/public/emergency/${token}`)).body.medicines).toEqual([])
    await abbu.patch(`/api/v1/members/${fam.members.abbu.memberId}/emergency`, { medicinesOverride: ['Insulin'] })
    expect((await anon().get<{ medicines: string[] }>(`/api/v1/public/emergency/${token}`)).body.medicines).toEqual([
      'Insulin',
    ])
    const all = await owner.get<{ cards: EmergencyCardDto[] }>('/api/v1/emergency/cards')
    expect(all.body.cards.map((c) => c.name)).toEqual(['Bipul', 'Nusrat', 'Abbu', 'Ammu', 'Ayaan'])
    expect(all.body.cards.find((c) => c.name === 'Abbu')?.canEdit).toBe(true)
    const abbuView = await abbu.get<{ cards: EmergencyCardDto[] }>('/api/v1/emergency/cards')
    expect(abbuView.body.cards.find((c) => c.name === 'Ammu')?.canEdit).toBe(false)
  })
})
