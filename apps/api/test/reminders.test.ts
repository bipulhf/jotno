import { beforeEach, describe, expect, test } from 'bun:test'
import type { RecordDetailDto } from '@jotno/shared/types/records'
import type { ReminderDto } from '@jotno/shared/types/reminders'
import { snoozeToken } from '../src/services/webpush'
import { Client, errCode, type FamilyBasic, loginAs, resetAll, runJobs, seed } from './helpers'

let fam: FamilyBasic
let owner: Client
let abbu: Client

type Note = { payload: { title: string; body: string; url: string; tag: string } }
const sink = async (userId: string | null) =>
  (await new Client().get<{ notifications: Note[] }>(`/api/__test/notifications?userId=${userId}`)).body.notifications
const setClock = (iso: string) => new Client().post('/api/__test/clock', { set: iso })

beforeEach(async () => {
  await resetAll()
  fam = await seed<FamilyBasic>('family_basic')
  owner = await loginAs('01711000001')
  abbu = await loginAs('01711000003')
})

async function prescription(details: Record<string, unknown>, memberId = fam.members.abbu.memberId) {
  const r = await owner.post<{ id: string }>('/api/v1/records/manual', {
    memberId,
    type: 'prescription',
    recordDate: '2026-11-09',
    details: { doctorName: 'Dr. Rahman', ...details },
  })
  const d = await owner.get<RecordDetailDto>(`/api/v1/records/${r.body.id}`)
  return d.body
}

describe('medicine reminders', () => {
  test('1+0+1 · 7 days → both recipients notified at 08:00 with dose, timing and time; once only', async () => {
    const rec = await prescription({
      medicines: [
        {
          rawText: 'Cap. Seclo 20 mg',
          brand: 'Seclo',
          strength: '20 mg',
          form: 'capsule',
          dosePattern: '1+0+1',
          timing: 'before_meal',
          durationDays: 7,
        },
      ],
    })
    const made = await owner.post<{ ids: string[] }>(`/api/v1/reminders/from-record/${rec.id}`, {
      prescriptionItemIds: [rec.medicines[0]?.id],
      followUp: false,
      recipientMemberIds: [fam.members.abbu.memberId, fam.members.bipul.memberId],
    })
    expect(made.status).toBe(201)
    const list = await owner.get<{ reminders: ReminderDto[]; today: string }>('/api/v1/reminders')
    expect(list.body.today).toBe('2026-11-09')
    expect(list.body.reminders[0]).toMatchObject({
      kind: 'medicine',
      title: 'Seclo 20 mg',
      next: '2026-11-09T15:00:00.000Z',
    })
    await setClock('2026-11-10T08:00:00+06:00')
    await runJobs()
    await runJobs()
    for (const u of [fam.members.abbu.userId, fam.members.bipul.userId]) {
      const n = await sink(u)
      expect(n).toHaveLength(1)
      expect(n[0]?.payload.title).toBe('💊 Abbu — Seclo 20 mg')
      expect(n[0]?.payload.body).toBe('১ ক্যাপসুল · খাবারের আগে · সকাল ৮:০০')
      expect(n[0]?.payload.url).toBe(`/app/family/${fam.members.abbu.memberId}?tab=medicines`)
    }
  })

  test('pause, resume, and family slot times move the next delivery; stopping the medicine ends it', async () => {
    const rec = await prescription({
      medicines: [{ rawText: 'Tab. Osartil 50 mg', dosePattern: '1+0+0', isContinuing: true }],
    })
    const [id] = (
      await owner.post<{ ids: string[] }>(`/api/v1/reminders/from-record/${rec.id}`, {
        prescriptionItemIds: [rec.medicines[0]?.id],
      })
    ).body.ids
    expect((await abbu.patch(`/api/v1/reminders/${id}`, { active: false })).status).toBe(200)
    await setClock('2026-11-10T08:00:00+06:00')
    await runJobs()
    expect(await sink(fam.members.abbu.userId)).toHaveLength(0)
    await abbu.patch(`/api/v1/reminders/${id}`, { active: true })
    expect(
      (
        await abbu.put('/api/v1/family/reminder-slots', {
          morning: '07:30',
          noon: '14:00',
          evening: '18:00',
          night: '21:00',
        })
      ).status,
    ).toBe(403)
    await owner.put('/api/v1/family/reminder-slots', {
      morning: '07:30',
      noon: '14:00',
      evening: '18:00',
      night: '21:00',
    })
    const r = (await owner.get<{ reminders: ReminderDto[] }>('/api/v1/reminders')).body.reminders[0]
    expect(r?.next).toBe('2026-11-11T01:30:00.000Z')
    await setClock('2026-11-11T07:30:00+06:00')
    await runJobs()
    expect(await sink(fam.members.abbu.userId)).toHaveLength(1)
    await owner.post(`/api/v1/medicines/${rec.medicines[0]?.id}/stop`)
    expect((await owner.get<{ reminders: ReminderDto[] }>('/api/v1/reminders')).body.reminders[0]?.active).toBe(false)
  })

  test('snooze (session and signed token) re-delivers 15 minutes later; bad tokens are rejected', async () => {
    const rec = await prescription({
      medicines: [{ rawText: 'Tab. Ace 500 mg', dosePattern: '1+0+0', durationDays: 3 }],
    })
    const [id] = (
      await owner.post<{ ids: string[] }>(`/api/v1/reminders/from-record/${rec.id}`, {
        prescriptionItemIds: [rec.medicines[0]?.id],
      })
    ).body.ids
    await setClock('2026-11-10T08:00:00+06:00')
    await runJobs()
    const token = snoozeToken(id as string, fam.members.abbu.userId as string)
    expect((await new Client().post('/api/v1/reminders/snooze-by-token', { token })).status).toBe(200)
    expect((await new Client().post('/api/v1/reminders/snooze-by-token', { token: `${token}x` })).status).toBe(404)
    await setClock('2026-11-10T08:10:00+06:00')
    await runJobs()
    expect(await sink(fam.members.abbu.userId)).toHaveLength(1)
    await setClock('2026-11-10T08:15:00+06:00')
    await runJobs()
    expect(await sink(fam.members.abbu.userId)).toHaveLength(2)
  })
})

describe('follow-up, vaccine and custom reminders', () => {
  test('"১ মাস পর" follow-up fires the day before at 09:00 and on the day', async () => {
    const rec = await prescription({ followUpDays: 30, medicines: [] })
    await owner.post(`/api/v1/reminders/from-record/${rec.id}`, { prescriptionItemIds: [], followUp: true })
    await setClock('2026-12-08T09:00:00+06:00')
    await runJobs()
    const n = await sink(fam.members.abbu.userId)
    expect(n).toHaveLength(1)
    expect(n[0]?.payload.title).toContain('ডাক্তারের কাছে আবার যাওয়ার দিন')
    expect(n[0]?.payload.body).toContain('আগামীকাল')
    await setClock('2026-12-09T09:00:00+06:00')
    await runJobs()
    expect(await sink(fam.members.abbu.userId)).toHaveLength(2)
  })

  test('a doctor visit added by hand is a follow-up reminder', async () => {
    const r = await owner.post<{ id: string }>('/api/v1/reminders', {
      memberId: fam.members.abbu.memberId,
      kind: 'follow_up',
      title: 'Dr. Rahman',
      schedule: { type: 'once', at: ['2026-11-12T17:00:00+06:00'] },
    })
    expect(r.status).toBe(201)
    const list = (await owner.get<{ reminders: ReminderDto[] }>('/api/v1/reminders')).body.reminders
    expect(list[0]).toMatchObject({ kind: 'follow_up', title: 'Dr. Rahman' })
    expect(
      (
        await owner.patch(`/api/v1/reminders/${r.body.id}`, {
          schedule: { type: 'once', at: ['2026-11-12T18:00:00+06:00'] },
        })
      ).status,
    ).toBe(200)
    await setClock('2026-11-12T18:00:00+06:00')
    await runJobs()
    const n = await sink(fam.members.abbu.userId)
    expect(n).toHaveLength(1)
    expect(n[0]?.payload.title).toBe('🩺 Abbu — Dr. Rahman')
    expect(n[0]?.payload.body).toBe('সন্ধ্যা ৬:০০')
  })

  test('custom repeat reminder; recipients must have a login; turned-off kind is not sent', async () => {
    const bad = await owner.post('/api/v1/reminders', {
      memberId: fam.members.ayaan.memberId,
      title: 'Vitamin D drops',
      schedule: { type: 'repeat', every: 'day', time: '09:00', start: '2026-11-10', end: null },
      recipientMemberIds: [fam.members.ayaan.memberId],
    })
    expect(errCode(bad)).toBe('VALIDATION_FAILED')
    const ok = await owner.post<{ id: string }>('/api/v1/reminders', {
      memberId: fam.members.ayaan.memberId,
      title: 'Vitamin D drops',
      schedule: { type: 'repeat', every: 'day', time: '09:00', start: '2026-11-10', end: null },
    })
    expect(ok.status).toBe(201)
    // Ayaan has no login → the creator receives it
    await owner.put('/api/v1/me/notifications', {
      medicine: true,
      follow_up: true,
      vaccine: true,
      custom: false,
      ready_to_check: true,
      plan: true,
    })
    await setClock('2026-11-10T09:00:00+06:00')
    await runJobs()
    expect(await sink(fam.members.bipul.userId)).toHaveLength(0)
    await owner.put('/api/v1/me/notifications', {
      medicine: true,
      follow_up: true,
      vaccine: true,
      custom: true,
      ready_to_check: true,
      plan: true,
    })
    await setClock('2026-11-11T09:00:00+06:00')
    await runJobs()
    const n = await sink(fam.members.bipul.userId)
    expect(n).toHaveLength(1)
    expect(n[0]?.payload.title).toBe('🔔 Vitamin D drops')
  })

  test('reminders of a private record stay private; other families see nothing', async () => {
    const r = await abbu.post<{ id: string }>('/api/v1/records/manual', {
      memberId: fam.members.abbu.memberId,
      type: 'prescription',
      recordDate: '2026-11-09',
      details: { medicines: [{ rawText: 'Cap. Sergel 20 mg', dosePattern: '1+0+1', durationDays: 5 }] },
    })
    await abbu.patch(`/api/v1/records/${r.body.id}`, { visibility: 'private' })
    const d = await abbu.get<RecordDetailDto>(`/api/v1/records/${r.body.id}`)
    expect(
      (
        await abbu.post(`/api/v1/reminders/from-record/${r.body.id}`, {
          prescriptionItemIds: [d.body.medicines[0]?.id],
        })
      ).status,
    ).toBe(201)
    expect((await abbu.get<{ reminders: ReminderDto[] }>('/api/v1/reminders')).body.reminders).toHaveLength(1)
    expect((await owner.get<{ reminders: ReminderDto[] }>('/api/v1/reminders')).body.reminders).toHaveLength(0)
    await seed('second_family')
    const karim = await loginAs('01811000001')
    expect((await karim.get<{ reminders: ReminderDto[] }>('/api/v1/reminders')).body.reminders).toHaveLength(0)
  })
})
