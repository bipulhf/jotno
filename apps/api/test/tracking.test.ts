import { beforeAll, describe, expect, test } from 'bun:test'
import type { LabSeriesDto } from '@jotno/shared/types/chat'
import type {
  ComingUpDto,
  DirectoryEntryDto,
  MedicinesDto,
  MemberTestDto,
  SpendingDto,
  VaccinesDto,
} from '@jotno/shared/types/health'
import { type Client, errCode, type FamilyBasic, loginAs, resetAll, seed } from './helpers'

type Fam = FamilyBasic & { records: Record<string, string> }
let fam: Fam
let owner: Client
let abbu: Client

beforeAll(async () => {
  await resetAll()
  fam = await seed<Fam>('family_with_records')
  owner = await loginAs('01711000001')
  abbu = await loginAs('01711000003')
})

describe('medicines', () => {
  test('current vs past from durations, "continue" and recent pharmacy entries; stop moves to past', async () => {
    const a = await owner.get<MedicinesDto>(`/api/v1/members/${fam.members.abbu.memberId}/medicines`)
    expect(a.status).toBe(200)
    const names = a.body.current.map((m) => m.name)
    expect(names).toEqual(expect.arrayContaining(['Osartil', 'Ecosprin']))
    const b = await owner.get<MedicinesDto>(`/api/v1/members/${fam.members.bipul.memberId}/medicines`)
    expect(b.body.current.map((m) => m.name)).toContain('Napa Extra')
    const ammu = await owner.get<MedicinesDto>(`/api/v1/members/${fam.members.ammu.memberId}/medicines`)
    expect(ammu.body.past.length).toBeGreaterThan(0)

    const osartil = a.body.current.find((m) => m.name === 'Osartil')
    // Abbu (member) may stop his own medicine; another member may not
    const nusratLike = await loginAs('01711000002') // admin
    expect((await abbu.post(`/api/v1/medicines/${osartil?.id}/stop`)).status).toBe(200)
    const after = await nusratLike.get<MedicinesDto>(`/api/v1/members/${fam.members.abbu.memberId}/medicines`)
    expect(after.body.current.map((m) => m.name)).not.toContain('Osartil')
    expect(after.body.past.flatMap((g) => g.items).find((m) => m.name === 'Osartil')?.stoppedOn).toBe('2026-11-09')
    const ammuItem = ammu.body.past[0]?.items[0]
    expect((await abbu.post(`/api/v1/medicines/${ammuItem?.id}/stop`)).status).toBe(403)
  })

  test("private medicines stay out of other members' lists", async () => {
    const o = await owner.get<MedicinesDto>(`/api/v1/members/${fam.members.abbu.memberId}/medicines`)
    const all = [...o.body.current, ...o.body.past.flatMap((g) => g.items)].map((m) => m.name)
    expect(all.join(' ')).not.toContain('Sergel')
    const a = await abbu.get<MedicinesDto>(`/api/v1/members/${fam.members.abbu.memberId}/medicines`)
    expect([...a.body.current, ...a.body.past.flatMap((g) => g.items)].map((m) => m.name).join(' ')).toContain('Sergel')
  })
})

describe('lab tests', () => {
  test('tests list with sparklines; series in canonical units; mixed-unit FBS on one scale', async () => {
    const t = await owner.get<{ tests: MemberTestDto[] }>(`/api/v1/members/${fam.members.ammu.memberId}/tests`)
    const a1c = t.body.tests.find((x) => x.key === 'hba1c')
    expect(a1c?.count).toBe(6)
    expect(a1c?.spark).toEqual([8.9, 8.1, 7.6, 7.9, 7.2, 7.0])
    const fbs = t.body.tests.find((x) => x.key === 'glucose_fasting')
    expect(fbs).toBeTruthy()
    const s = await owner.get<LabSeriesDto>(
      `/api/v1/members/${fam.members.ammu.memberId}/tests/series?key=glucose_fasting`,
    )
    expect(s.body.points.length).toBe(6)
    expect(new Set(s.body.points.map((p) => p.unit)).size).toBe(1)
    const range = await owner.get<LabSeriesDto>(
      `/api/v1/members/${fam.members.ammu.memberId}/tests/series?key=hba1c&from=2026-01-01`,
    )
    expect(range.body.points.map((p) => p.date)).toEqual(['2026-06-15', '2026-10-28'])
    expect(range.body.refLow).toBe(4)
  })
})

describe('vaccines', () => {
  test('EPI tracking for an under-five: schedule from DOB, statuses by clock, mark given → record', async () => {
    const id = fam.members.ayaan.memberId
    const before = await owner.get<VaccinesDto>(`/api/v1/members/${id}/vaccines`)
    expect(before.body).toMatchObject({ canTrack: true, tracking: false, schedule: [] })
    const on = await owner.put<VaccinesDto>(`/api/v1/members/${id}/epi`, { on: true })
    expect(on.body.tracking).toBe(true)
    const bcg = on.body.schedule.find((d) => d.vaccineCode === 'BCG')
    expect(bcg?.status).toBe('done')
    const penta1 = on.body.schedule.find((d) => d.vaccineCode === 'PENTA' && d.doseNumber === 1)
    expect(penta1?.status).toBe('overdue')
    expect(on.body.schedule.find((d) => d.vaccineCode === 'MR' && d.doseNumber === 1)?.status).toBe('upcoming')
    const given = await owner.post<{ recordId: string }>(`/api/v1/members/${id}/vaccines/given`, {
      scheduleItemId: penta1?.scheduleItemId,
      givenOn: '2026-11-08',
      place: 'Upazila Health Complex',
    })
    expect(given.status).toBe(201)
    const after = await owner.get<VaccinesDto>(`/api/v1/members/${id}/vaccines`)
    expect(after.body.schedule.find((d) => d.scheduleItemId === penta1?.scheduleItemId)?.given).toMatchObject({
      date: '2026-11-08',
      recordId: given.body.recordId,
    })
    const up = await owner.get<ComingUpDto>('/api/v1/home/coming-up')
    expect(up.body.items.some((i) => i.kind === 'vaccine' && i.memberId === id)).toBe(true)
  })

  test('adults cannot be tracked; members cannot change others', async () => {
    const r = await owner.put(`/api/v1/members/${fam.members.abbu.memberId}/epi`, { on: true })
    expect(errCode(r)).toBe('VALIDATION_FAILED')
    expect((await abbu.put(`/api/v1/members/${fam.members.ayaan.memberId}/epi`, { on: false })).status).toBe(403)
  })
})

describe('spending', () => {
  test('totals, month bars, breakdowns and claimable bills (visible records only)', async () => {
    const s = await owner.get<SpendingDto>('/api/v1/spending?from=2026-01-01&to=2026-12-31')
    expect(s.status).toBe(200)
    expect(s.body.byMonth).toHaveLength(12)
    expect(s.body.byMonth.reduce((n, m) => n + m.total, 0)).toBe(s.body.total)
    expect(s.body.byCategory.reduce((n, c) => n + c.total, 0)).toBe(s.body.total)
    expect(s.body.byMember.map((m) => m.name)).toContain('Ammu')
    expect(s.body.claimable.bills.length).toBeGreaterThan(0)
    expect(s.body.claimable.total).toBe(s.body.claimable.bills.reduce((n, b) => n + b.amount, 0))
    expect(s.body.reimbursed).toBe(4000)
    const onlyBipul = await owner.get<SpendingDto>(
      `/api/v1/spending?from=2026-01-01&members=${fam.members.bipul.memberId}`,
    )
    expect(onlyBipul.body.byMember.map((m) => m.name)).toEqual(['Bipul'])
  })
})

describe('directory', () => {
  test('lists doctors with visits; admin merges duplicates and records follow', async () => {
    const mk = (doctorName: string) =>
      owner.post<{ id: string }>('/api/v1/records/manual', {
        memberId: fam.members.bipul.memberId,
        type: 'prescription',
        recordDate: '2026-09-01',
        details: { doctorName, medicines: [{ rawText: 'Tab. Ace 500 mg' }] },
      })
    const r1 = await mk('Dr. Kamrul Islam')
    const r2 = await mk('Kamrul Islam (Medicine)')
    const list = await owner.get<{ entries: DirectoryEntryDto[] }>('/api/v1/directory/doctors')
    const a = list.body.entries.find((e) => e.name === 'Dr. Kamrul Islam')
    const b = list.body.entries.find((e) => e.name === 'Kamrul Islam (Medicine)')
    expect(a && b).toBeTruthy()
    expect((await abbu.post('/api/v1/directory/doctors/merge', { keepId: a?.id, mergeIds: [b?.id] })).status).toBe(403)
    expect((await owner.post('/api/v1/directory/doctors/merge', { keepId: a?.id, mergeIds: [b?.id] })).status).toBe(200)
    const after = await owner.get<{ entries: DirectoryEntryDto[] }>('/api/v1/directory/doctors')
    expect(after.body.entries.find((e) => e.id === b?.id)).toBeUndefined()
    expect(after.body.entries.find((e) => e.id === a?.id)?.visits).toBe(2)
    const rec = await owner.get<{ doctor: { id: string } }>(`/api/v1/records/${r2.body.id}`)
    expect(rec.body.doctor.id).toBe(a?.id as string)
    void r1
    await owner.patch(`/api/v1/directory/doctors/${a?.id}`, { specialty: 'Medicine' })
    const fac = await owner.get<{ entries: DirectoryEntryDto[] }>('/api/v1/directory/facilities')
    expect(fac.body.entries.length).toBeGreaterThan(0)
  })

  test("one doctor's or hospital's visits: the record list filters by them, and private records stay hidden", async () => {
    const docs = await owner.get<{ entries: DirectoryEntryDto[] }>('/api/v1/directory/doctors')
    const farhana = docs.body.entries.find((e) => e.name.includes('Farhana'))
    expect(farhana).toBeTruthy()
    const visits = await owner.get<{ items: { doctorName: string | null }[] }>(`/api/v1/records?doctor=${farhana?.id}`)
    expect(visits.status).toBe(200)
    expect(visits.body.items.length).toBe(farhana?.visits as number)
    expect(visits.body.items.every((r) => r.doctorName?.includes('Farhana'))).toBe(true)

    const facs = await owner.get<{ entries: DirectoryEntryDto[] }>('/api/v1/directory/facilities')
    const fac = facs.body.entries[0]
    const atFac = await owner.get<{ items: { facilityName: string | null }[] }>(`/api/v1/records?facility=${fac?.id}`)
    expect(atFac.body.items.length).toBe(fac?.visits as number)
    expect(atFac.body.items.every((r) => r.facilityName === fac?.name)).toBe(true)
    expect((await owner.get('/api/v1/records?doctor=not-a-uuid')).status).toBe(400)
  })
})
