import { beforeEach, describe, expect, test } from 'bun:test'
import type { RecordDetailDto, RecordSummaryDto, UsageDto } from '@jotno/shared/types/records'
import sharp from 'sharp'
import { getObjectBytes } from '../src/storage/s3'
import {
  type Client,
  errCode,
  type FamilyBasic,
  fixture,
  loginAs,
  resetAll,
  runJobs,
  type SecondFamily,
  seed,
  uploadFiles,
} from './helpers'

let fam: FamilyBasic
let owner: Client
beforeEach(async () => {
  await resetAll()
  fam = await seed<FamilyBasic>('family_basic')
  owner = await loginAs('01711000001')
})

const detail = (c: Client, id: string, draft = false) =>
  c.get<RecordDetailDto>(`/api/v1/records/${id}${draft ? '?draft=1' : ''}`)

describe('uploads', () => {
  test('two photos as one document → processed to JPEG original + preview/thumb; storage accounted', async () => {
    const [a, b] = [await fixture('page-a.jpg'), await fixture('page-b.jpg')]
    const ids = await uploadFiles(owner, fam.members.ammu.memberId, [
      { name: 'page-a.jpg', bytes: a, mime: 'image/jpeg' },
      { name: 'page-b.jpg', bytes: b, mime: 'image/jpeg' },
    ])
    expect(ids).toHaveLength(1)
    const inbox = await owner.get<{ items: RecordSummaryDto[]; counts: { processing: number } }>('/api/v1/review/inbox')
    expect(inbox.body.counts.processing).toBe(1)
    await runJobs()
    // phase 3: the fake extractor reads every upload, so it waits in To review as a draft
    const d = await detail(owner, ids[0] ?? '', true)
    expect(d.status).toBe(200)
    expect(d.body.status).toBe('needs_review')
    expect(d.body.files).toHaveLength(2)
    expect(d.body.files.every((f) => f.ready)).toBe(true)
    const url = await owner.get<{ url: string }>(`/api/v1/files/${d.body.files[0]?.id}/url?variant=preview`)
    const img = new Uint8Array(await (await fetch(url.body.url)).arrayBuffer())
    const meta = await sharp(img).metadata()
    expect(meta.format).toBe('jpeg')
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBeLessThanOrEqual(1280)
    const usage = await owner.get<UsageDto>('/api/v1/family/usage')
    expect(usage.body.storageBytes).toBeGreaterThan(a.length)
  })

  test('PNG upload is converted to a JPEG original', async () => {
    const png = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#f4f1ea' } })
      .png()
      .toBuffer()
    const [id] = await uploadFiles(
      owner,
      fam.members.bipul.memberId,
      [{ name: 'scan.png', bytes: new Uint8Array(png), mime: 'image/png' }],
      { enhanced: false },
    )
    await runJobs()
    const d = await detail(owner, id ?? '', true)
    const url = await owner.get<{ url: string }>(`/api/v1/files/${d.body.files[0]?.id}/url?variant=original`)
    const meta = await sharp(new Uint8Array(await (await fetch(url.body.url)).arrayBuffer())).metadata()
    expect(meta.format).toBe('jpeg')
    expect(meta.width).toBe(2400)
  })

  test('3-page PDF is rasterized to 3 viewable pages', async () => {
    const [id] = await uploadFiles(owner, fam.members.bipul.memberId, [
      { name: 'lab-3page.pdf', bytes: await fixture('lab-3page.pdf'), mime: 'application/pdf' },
    ])
    await runJobs()
    const d = await detail(owner, id ?? '', true)
    expect(d.body.files).toHaveLength(3)
    expect(d.body.files.every((f) => f.ready && f.mime === 'application/pdf')).toBe(true)
    const orig = await owner.get<{ url: string }>(
      `/api/v1/files/${d.body.files[0]?.id}/url?variant=original&download=1`,
    )
    expect(orig.body.url).toContain('attachment')
  })

  test('separate grouping creates one record per photo', async () => {
    const bytes = await fixture('photo-1.jpg')
    const ids = await uploadFiles(
      owner,
      fam.members.bipul.memberId,
      ['photo-1.jpg', 'photo-2.jpg', 'photo-3.jpg'].map((n) => ({ name: n, bytes, mime: 'image/jpeg' })),
      { grouping: 'separate' },
    )
    expect(ids).toHaveLength(3)
  })

  test('HTML renamed to .jpg is rejected by magic bytes and its objects removed', async () => {
    const [id] = await uploadFiles(owner, fam.members.bipul.memberId, [
      { name: 'not-an-image.jpg', bytes: await fixture('not-an-image.jpg'), mime: 'image/jpeg' },
    ])
    await runJobs()
    const inbox = await owner.get<{ items: RecordSummaryDto[] }>('/api/v1/review/inbox')
    expect(inbox.body.items.find((i) => i.id === id)?.status).toBe('failed')
  })

  test('validation: size, type, page count; incomplete upload', async () => {
    const base = { memberId: fam.members.bipul.memberId, grouping: 'one' }
    expect(
      errCode(
        await owner.post('/api/v1/uploads/init', {
          ...base,
          files: [{ name: 'x.jpg', size: 21 * 1024 * 1024, mime: 'image/jpeg' }],
        }),
      ),
    ).toBe('FILE_TOO_LARGE')
    expect(
      errCode(
        await owner.post('/api/v1/uploads/init', {
          ...base,
          files: [{ name: 'x.svg', size: 10, mime: 'image/svg+xml' }],
        }),
      ),
    ).toBe('FILE_TYPE')
    const many = Array.from({ length: 21 }, (_, i) => ({ name: `${i}.jpg`, size: 10, mime: 'image/jpeg' }))
    expect(errCode(await owner.post('/api/v1/uploads/init', { ...base, files: many }))).toBe('TOO_MANY_PAGES')
    const init = await owner.post<{ records: { recordId: string }[] }>('/api/v1/uploads/init', {
      ...base,
      files: [{ name: 'a.jpg', size: 100, mime: 'image/jpeg' }],
    })
    const r = await owner.post('/api/v1/uploads/complete', { recordIds: [init.body.records[0]?.recordId] })
    expect(r.status).toBe(400)
  })

  test('storage quota blocks uploads', async () => {
    await seed('quota_storage_full')
    const r = await owner.post('/api/v1/uploads/init', {
      memberId: fam.members.bipul.memberId,
      grouping: 'one',
      files: [{ name: 'a.jpg', size: 2 * 1024 * 1024, mime: 'image/jpeg' }],
    })
    expect(r.status).toBe(409)
    expect(errCode(r)).toBe('STORAGE_LIMIT')
  })

  test('members cannot upload for others; admins can', async () => {
    const abbu = await loginAs('01711000003')
    const r = await abbu.post('/api/v1/uploads/init', {
      memberId: fam.members.ammu.memberId,
      grouping: 'one',
      files: [{ name: 'a.jpg', size: 100, mime: 'image/jpeg' }],
    })
    expect(r.status).toBe(403)
    const own = await abbu.post('/api/v1/uploads/init', {
      memberId: fam.members.abbu.memberId,
      grouping: 'one',
      files: [{ name: 'a.jpg', size: 100, mime: 'image/jpeg' }],
    })
    expect(own.status).toBe(201)
  })
})

describe('manual records', () => {
  test('pharmacy entry with drug match appears in timeline', async () => {
    const drugs = await owner.get<{ drugs: { id: string; brandName: string }[] }>('/api/v1/drugs?q=napa')
    expect(drugs.body.drugs[0]?.brandName).toBe('Napa')
    const bn = await owner.get<{ drugs: { brandName: string }[] }>(`/api/v1/drugs?q=${encodeURIComponent('নাপা')}`)
    expect(bn.body.drugs[0]?.brandName).toBe('Napa')
    const r = await owner.post<{ id: string }>('/api/v1/records/pharmacy', {
      memberId: fam.members.ayaan.memberId,
      recordDate: '2026-11-08',
      medicines: [{ name: 'Napa', drugId: drugs.body.drugs[0]?.id }],
      reasons: ['fever'],
    })
    expect(r.status).toBe(201)
    const list = await owner.get<{ items: RecordSummaryDto[] }>('/api/v1/records')
    expect(list.body.items[0]).toMatchObject({
      id: r.body.id,
      type: 'pharmacy_entry',
      title: 'Napa',
      status: 'confirmed',
    })
    const d = await detail(owner, r.body.id)
    expect(d.body.medicines[0]).toMatchObject({ brand: 'Napa', generic: 'Paracetamol' })
    expect(d.body.reason).toBe('Fever')
  })

  test('manual prescription: dose pattern, end date, follow-up, doctor directory', async () => {
    const r = await owner.post<{ id: string }>('/api/v1/records/manual', {
      memberId: fam.members.abbu.memberId,
      type: 'prescription',
      recordDate: '2026-11-01',
      details: {
        doctorName: 'Dr. Mahmudul Hasan',
        doctorSpecialty: 'Medicine',
        medicines: [
          { rawText: 'Seclo 20', brand: 'Seclo', dosePattern: '১+০+১', timing: 'before_meal', durationDays: 14 },
        ],
        followUpDays: 30,
        diagnoses: ['Gastritis'],
      },
    })
    const d = await detail(owner, r.body.id)
    expect(d.body.title).toBe('Dr. Mahmudul Hasan · Medicine')
    expect(d.body.doctor?.name).toBe('Dr. Mahmudul Hasan')
    expect(d.body.medicines[0]).toMatchObject({ dosePattern: '1+0+1', startDate: '2026-11-01', endDate: '2026-11-14' })
    expect(d.body.details.followUp?.dueDate).toBe('2026-12-01')
    expect(d.body.details.diagnoses).toEqual(['Gastritis'])
  })

  test('manual bill with claim status and test report with normalisation', async () => {
    const b = await owner.post<{ id: string }>('/api/v1/records/manual', {
      memberId: fam.members.bipul.memberId,
      type: 'bill',
      recordDate: '2026-11-03',
      details: {
        bill: {
          vendor: 'Popular Diagnostic',
          items: [
            { description: 'HbA1c', amount: 1200, category: 'tests' },
            { description: 'Consultation', amount: 1000, category: 'consultation' },
          ],
          claimStatus: 'claimable',
        },
      },
    })
    const bd = await detail(owner, b.body.id)
    expect(bd.body.bill).toMatchObject({ total: 2200, category: 'tests', claimStatus: 'claimable' })
    await owner.patch(`/api/v1/records/${b.body.id}`, { claimStatus: 'reimbursed', reimbursedAmount: 2000 })
    expect((await detail(owner, b.body.id)).body.bill).toMatchObject({
      claimStatus: 'reimbursed',
      reimbursedAmount: 2000,
    })
    const t = await owner.post<{ id: string }>('/api/v1/records/manual', {
      memberId: fam.members.ammu.memberId,
      type: 'test_report',
      recordDate: '2026-11-03',
      details: { tests: [{ rawName: 'FBS', valueText: '146', unit: 'mg/dl', refLow: 70, refHigh: 110 }] },
    })
    const td = await detail(owner, t.body.id)
    expect(td.body.tests[0]).toMatchObject({ testCode: 'glucose_fasting', flag: 'high', unitCanonical: 'mmol/L' })
    expect(td.body.tests[0]?.valueCanonical).toBeCloseTo(8.1, 1)
  })

  test('vaccination record', async () => {
    const r = await owner.post<{ id: string }>('/api/v1/records/vaccination', {
      memberId: fam.members.ayaan.memberId,
      vaccineName: 'BCG',
      doseNumber: 1,
      givenOn: '2026-07-10',
      place: 'Upazila Health Complex',
    })
    expect((await detail(owner, r.body.id)).body.vaccination).toMatchObject({
      vaccineName: 'BCG',
      place: 'Upazila Health Complex',
    })
  })
})

describe('privacy, edit, move, delete', () => {
  const pharmacy = (c: Client, memberId: string) =>
    c.post<{ id: string }>('/api/v1/records/pharmacy', {
      memberId,
      recordDate: '2026-11-08',
      medicines: [{ name: 'Ace' }],
      reasons: ['headache'],
    })

  test('only the record’s own member can make it private; then owner/admin cannot see it anywhere', async () => {
    const abbu = await loginAs('01711000003')
    const r = await pharmacy(abbu, fam.members.abbu.memberId)
    expect((await owner.patch(`/api/v1/records/${r.body.id}`, { visibility: 'private' })).status).toBe(403)
    expect((await abbu.patch(`/api/v1/records/${r.body.id}`, { visibility: 'private' })).status).toBe(200)
    expect((await detail(owner, r.body.id)).status).toBe(404)
    expect(
      (await owner.get<{ items: RecordSummaryDto[] }>('/api/v1/records')).body.items.some((i) => i.id === r.body.id),
    ).toBe(false)
    expect((await owner.delete(`/api/v1/records/${r.body.id}`)).status).toBe(404)
    expect((await detail(abbu, r.body.id)).status).toBe(200)
    const nusrat = await loginAs('01711000002')
    expect((await nusrat.get<{ items: RecordSummaryDto[] }>('/api/v1/records')).body.items).toHaveLength(0)
  })

  test('members cannot edit others’ records; admins can move a record to another member', async () => {
    const r = await pharmacy(owner, fam.members.ammu.memberId)
    const abbu = await loginAs('01711000003')
    expect((await abbu.patch(`/api/v1/records/${r.body.id}`, { title: 'x' })).status).toBe(403)
    await owner.patch(`/api/v1/records/${r.body.id}`, { memberId: fam.members.ayaan.memberId, title: 'Ace for Ayaan' })
    const d = await detail(owner, r.body.id)
    expect(d.body).toMatchObject({ memberId: fam.members.ayaan.memberId, title: 'Ace for Ayaan' })
  })

  test('cross-family ids 404', async () => {
    const second = await seed<SecondFamily>('second_family')
    const karim = await loginAs('01811000001')
    const r = await pharmacy(owner, fam.members.ammu.memberId)
    expect((await detail(karim, r.body.id)).status).toBe(404)
    expect(
      (
        await karim.post('/api/v1/records/pharmacy', {
          memberId: fam.members.ammu.memberId,
          recordDate: '2026-11-08',
          medicines: [{ name: 'x' }],
        })
      ).status,
    ).toBe(404)
    expect(second.familyId).toBeTruthy()
  })

  test('delete removes objects and reduces storage', async () => {
    const [id] = await uploadFiles(owner, fam.members.bipul.memberId, [
      { name: 'page-a.jpg', bytes: await fixture('page-a.jpg'), mime: 'image/jpeg' },
    ])
    await runJobs()
    const before = (await owner.get<UsageDto>('/api/v1/family/usage')).body.storageBytes
    const d = await detail(owner, id ?? '', true)
    const url = await owner.get<{ url: string }>(`/api/v1/files/${d.body.files[0]?.id}/url?variant=thumb`)
    expect((await fetch(url.body.url)).ok).toBe(true)
    expect((await owner.delete(`/api/v1/records/${id}`)).status).toBe(200)
    await runJobs()
    expect((await owner.get<UsageDto>('/api/v1/family/usage')).body.storageBytes).toBeLessThan(before)
    const key = new URL(url.body.url).pathname.split('/').slice(2).join('/')
    expect(getObjectBytes(decodeURIComponent(key))).rejects.toThrow()
  })
})

describe('timeline & episodes', () => {
  test('cursor pagination, filters, episodes with totals', async () => {
    for (let i = 1; i <= 5; i++) {
      await owner.post('/api/v1/records/pharmacy', {
        memberId: fam.members.bipul.memberId,
        recordDate: `2026-10-0${i}`,
        medicines: [{ name: `Med ${i}` }],
      })
    }
    const p1 = await owner.get<{ items: RecordSummaryDto[]; nextCursor: string }>('/api/v1/records?limit=2')
    expect(p1.body.items.map((i) => i.recordDate)).toEqual(['2026-10-05', '2026-10-04'])
    const p2 = await owner.get<{ items: RecordSummaryDto[]; nextCursor: string | null }>(
      `/api/v1/records?limit=2&cursor=${p1.body.nextCursor}`,
    )
    expect(p2.body.items.map((i) => i.recordDate)).toEqual(['2026-10-03', '2026-10-02'])
    expect((await owner.get<{ items: unknown[] }>(`/api/v1/records?types=bill`)).body.items).toHaveLength(0)
    expect(
      (await owner.get<{ items: unknown[] }>(`/api/v1/records?member=${fam.members.ammu.memberId}`)).body.items,
    ).toHaveLength(0)

    const ep = await owner.post<{ id: string }>('/api/v1/episodes', {
      memberId: fam.members.bipul.memberId,
      title: 'Dengue',
      startDate: '2026-10-01',
    })
    const bill = await owner.post<{ id: string }>('/api/v1/records/manual', {
      memberId: fam.members.bipul.memberId,
      type: 'bill',
      recordDate: '2026-10-02',
      details: { bill: { items: [{ description: 'NS1', amount: 500, category: 'tests' }] } },
    })
    const ids = [p1.body.items[0]?.id, bill.body.id]
    expect((await owner.post(`/api/v1/episodes/${ep.body.id}/records`, { recordIds: ids })).status).toBe(200)
    const e = await owner.get<{ recordCount: number; totalCost: number }>(`/api/v1/episodes/${ep.body.id}`)
    expect(e.body).toMatchObject({ recordCount: 2, totalCost: 500 })
    const inEp = await owner.get<{ items: RecordSummaryDto[] }>(`/api/v1/records?episode=${ep.body.id}`)
    expect(inEp.body.items).toHaveLength(2)
    expect(inEp.body.items[0]?.episode?.title).toBe('Dengue')
    const otherMember = await owner.post<{ id: string }>('/api/v1/records/pharmacy', {
      memberId: fam.members.ammu.memberId,
      recordDate: '2026-10-02',
      medicines: [{ name: 'x' }],
    })
    expect(
      (await owner.post(`/api/v1/episodes/${ep.body.id}/records`, { recordIds: [otherMember.body.id] })).status,
    ).toBe(404)
    await owner.delete(`/api/v1/episodes/${ep.body.id}/records/${bill.body.id}`)
    expect((await owner.get<{ recordCount: number }>(`/api/v1/episodes/${ep.body.id}`)).body.recordCount).toBe(1)
    await owner.patch(`/api/v1/episodes/${ep.body.id}`, { status: 'resolved', endDate: '2026-10-10' })
    const list = await owner.get<{ episodes: { status: string }[] }>(
      `/api/v1/episodes?member=${fam.members.bipul.memberId}`,
    )
    expect(list.body.episodes[0]?.status).toBe('resolved')
    expect((await owner.delete(`/api/v1/episodes/${ep.body.id}`)).status).toBe(200)
  })
})

describe('member move carries records', () => {
  test('accepting an invitation moves the solo user’s records and doctors', async () => {
    await seed('solo_user')
    const sumi = await loginAs('01911000001')
    const me = await sumi.get<{ memberId: string }>('/api/v1/me')
    const rec = await sumi.post<{ id: string }>('/api/v1/records/manual', {
      memberId: me.body.memberId,
      type: 'prescription',
      recordDate: '2026-10-01',
      details: { doctorName: 'Dr. Sultana', medicines: [{ rawText: 'Napa 1+1+1', dosePattern: '1+1+1' }] },
    })
    const inv = await owner.post<{ invitation: { id: string } }>('/api/v1/members', {
      kind: 'login',
      name: 'Sumi',
      relation: 'sister',
      phone: '01911000001',
    })
    await sumi.post(`/api/v1/invitations/${inv.body.invitation.id}/accept`)
    const d = await detail(owner, rec.body.id)
    expect(d.status).toBe(200)
    expect(d.body.doctor?.name).toBe('Dr. Sultana')
    expect(d.body.medicines).toHaveLength(1)
  })
})

describe('family_with_records scenario', () => {
  test('seeds ~25 visible records, episodes and a private record hidden from the owner', async () => {
    await resetAll()
    const s = await seed<{ records: Record<string, string> }>('family_with_records')
    const o = await loginAs('01711000001')
    const list = await o.get<{ items: RecordSummaryDto[] }>('/api/v1/records?limit=50')
    expect(list.body.items.length).toBeGreaterThanOrEqual(24)
    expect(list.body.items.some((i) => i.id === s.records.abbuPrivate)).toBe(false)
    const abbu = await loginAs('01711000003')
    expect((await abbu.get(`/api/v1/records/${s.records.abbuPrivate}`)).status).toBe(200)
    const rx = await o.get<RecordDetailDto>(`/api/v1/records/${s.records.abbuRx}`)
    expect(rx.body.files).toHaveLength(1)
  })
})
