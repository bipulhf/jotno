import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { emptyExtraction } from '@jotno/ai/extraction/schema'
import { FakeExtractor } from '@jotno/ai/fake/extractor'
import type { MedicinePickItem } from '@jotno/ai/types'
import type { AdminAiQualityDto } from '@jotno/shared/types/admin'
import type { RecordDetailDto, UsageDto } from '@jotno/shared/types/records'
import type { ConfirmResult, ReviewDto } from '@jotno/shared/types/review'
import { sql } from '../src/db'
import { failStaleUploads } from '../src/jobs/process-upload'
import { claimJobs, runJob } from '../src/jobs/queue'
import { fixturesDir, setExtractorForTests } from '../src/services/ai'
import { takeQuota } from '../src/services/quota'
import { Client, errCode, type FamilyBasic, fixture, loginAs, resetAll, runJobs, seed, uploadFiles } from './helpers'

let fam: FamilyBasic
let owner: Client
beforeEach(async () => {
  await resetAll()
  fam = await seed<FamilyBasic>('family_basic')
  owner = await loginAs('01711000001')
})

const upload = async (name: string, memberId = fam.members.bipul.memberId, typeHint: string | null = null) => {
  const [id] = await uploadFiles(
    owner,
    memberId,
    [{ name, bytes: await fixture(name), mime: name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg' }],
    { typeHint },
  )
  await runJobs()
  return id as string
}
const review = (id: string) => owner.get<ReviewDto>(`/api/v1/review/${id}`)
afterEach(() => setExtractorForTests(null))

describe('extraction & review', () => {
  test('handwritten Bangla prescription → needs_review with checks, matched drugs, unmatched flagged', async () => {
    const id = await upload('rx-handwritten-bn-01.jpg')
    const r = await review(id)
    expect(r.body.status).toBe('needs_review')
    const d = r.body.draft!
    expect(d.type).toBe('prescription')
    expect(d.recordDate).toBe('2026-11-05')
    const seclo = d.medicines[0]!
    expect(seclo).toMatchObject({
      brand: 'Seclo',
      generic: 'Omeprazole',
      dosePattern: '1+0+1',
      matched: true,
      timing: 'before_meal',
      durationDays: 14,
    })
    expect(d.medicines[3]).toMatchObject({ matched: false, isContinuing: true })
    expect(d.checks.map((c) => c.path)).toEqual(expect.arrayContaining(['documentDate', 'medicines.2', 'medicines.3']))
    expect(d.followUpDays).toBe(7)
    expect(d.warnings.nameMismatch).toBeNull()
    const usage = await owner.get<UsageDto>('/api/v1/family/usage')
    expect(usage.body.aiUploads).toBe(1)
  })

  test('second look: an unsure line picked from the register is filled in and still marked for checking', async () => {
    const asked: MedicinePickItem[] = []
    class SecondLookExtractor extends FakeExtractor {
      async pickMedicines(input: { items: MedicinePickItem[] }) {
        asked.push(...input.items)
        // picks the first candidate for the Fexo line, nothing for the others
        const picks = input.items.map((it) => (it.rawText.includes('Fexo') ? 0 : null))
        return { picks, usage: { inputTokens: 0, outputTokens: 0, model: 'fake', provider: 'fake' as const } }
      }
    }
    setExtractorForTests(new SecondLookExtractor(fixturesDir()))
    const d = (await review(await upload('rx-handwritten-bn-01.jpg'))).body.draft!
    // sure lines are not asked again
    expect(asked.some((it) => it.rawText.includes('Seclo'))).toBe(false)
    const fexo = asked.find((it) => it.rawText.includes('Fexo'))
    expect(fexo?.candidates.length).toBeGreaterThan(0)
    expect(d.medicines[2]).toMatchObject({ matched: true, closeMatch: true, secondLook: true })
    expect(d.medicines[2]?.brand).toBe(fexo?.candidates[0]?.split(' ')[0])
    expect(d.medicines[3]?.secondLook).toBeUndefined()
    expect(d.checks.map((c) => c.path)).toContain('medicines.2')
  })

  test('penicillin-class medicine for Ammu raises an allergy warning; name mismatch shown', async () => {
    const id = await upload('rx-penicillin-01.jpg', fam.members.ammu.memberId)
    const d = (await review(id)).body.draft!
    expect(d.warnings.allergies[0]).toMatchObject({ allergy: 'Penicillin', via: 'class', className: 'penicillin' })
    expect(d.warnings.nameMismatch).toEqual({ docName: 'Rahima Begum' })
  })

  test('lab report → canonical tests with flags and unit conversion', async () => {
    const id = await upload('lab-diabetes-01.jpg', fam.members.bipul.memberId)
    const d = (await review(id)).body.draft!
    expect(d.type).toBe('test_report')
    const fbs = d.tests.find((t) => t.rawName === 'Fasting Blood Sugar')!
    expect(fbs).toMatchObject({ testCode: 'glucose_fasting', flag: 'high', unitRecognised: true })
    expect(d.tests.find((t) => t.rawName === 'Urine Sugar')?.testCode).toBe('urine_sugar')
  })

  test('confirm writes medicines, follow-up; returns reminder + episode suggestions', async () => {
    const id = await upload('rx-printed-01.jpg', fam.members.abbu.memberId)
    const r = await review(id)
    const d = r.body.draft!
    await owner.post('/api/v1/episodes', {
      memberId: fam.members.abbu.memberId,
      title: 'Heart check-ups',
      startDate: '2026-01-01',
    })
    const c = await owner.post<ConfirmResult>(`/api/v1/review/${id}/confirm`, {
      type: d.type,
      recordDate: d.recordDate,
      details: {
        doctorName: d.doctorName,
        doctorSpecialty: d.doctorSpecialty,
        medicines: d.medicines,
        followUpDays: d.followUpDays,
        diagnoses: d.diagnoses,
      },
    })
    expect(c.status).toBe(200)
    expect(c.body.suggestedReminders.map((s) => s.kind)).toEqual(['medicine', 'medicine', 'medicine', 'follow_up'])
    expect(c.body.suggestedReminders[0]).toMatchObject({ slots: ['morning'], end: null })
    expect(c.body.episodeSuggestions[0]?.title).toBe('Heart check-ups')
    const rec = await owner.get<RecordDetailDto>(`/api/v1/records/${id}`)
    expect(rec.body.status).toBe('confirmed')
    expect(rec.body.medicines.map((m) => m.generic)).toEqual(['Losartan Potassium', 'Aspirin', 'Amlodipine'])
    expect(rec.body.details.followUp?.dueDate).toBe('2026-11-19')
    expect(
      (await owner.post(`/api/v1/review/${id}/confirm`, { type: 'prescription', recordDate: '2026-10-20' })).status,
    ).toBe(409)
  })

  test('confirming a draft records what was corrected, as counts the platform admin can read', async () => {
    const id = await upload('rx-handwritten-bn-01.jpg')
    const d = (await review(id)).body.draft!
    const medicines = d.medicines.map((m, i) => (i === 1 ? { ...m, dosePattern: '1+0+0' } : m))
    const c = await owner.post(`/api/v1/review/${id}/confirm`, {
      type: d.type,
      recordDate: '2026-11-04',
      details: { doctorName: d.doctorName, medicines, followUpDays: d.followUpDays, complaints: d.complaints },
    })
    expect(c.status).toBe(200)
    await seed('platform_admin')
    const admin = await loginAs('01999000000')
    const q = await admin.get<AdminAiQualityDto>('/api/v1/admin/ai-quality')
    expect(q.status).toBe(200)
    const v = q.body.reading[0]!
    expect(v).toMatchObject({ model: 'fake-extractor', documents: 1 })
    expect(v.fields.recordDate).toEqual({ total: 1, changed: 1 })
    expect(v.fields.medicineDose).toEqual({ total: d.medicines.length, changed: 1 })
    expect(v.fields.medicineName).toEqual({ total: d.medicines.length, changed: 0 })
    expect(JSON.stringify(q.body)).not.toMatch(/Seclo|Napa|Fexo/)
  })

  test('fail- fixture → failed; retry consumes quota; manual confirm works', async () => {
    const id = await upload('fail-blurry-01.jpg')
    expect((await review(id)).body.status).toBe('failed')
    expect((await owner.get<UsageDto>('/api/v1/family/usage')).body.aiUploads).toBe(0)
    await owner.post(`/api/v1/review/${id}/retry`)
    await runJobs()
    expect((await review(id)).body.status).toBe('failed')
    const c = await owner.post(`/api/v1/review/${id}/confirm`, {
      type: 'other',
      recordDate: '2026-11-01',
      details: { summary: 'Blurry note' },
    })
    expect(c.status).toBe(200)
  })

  test('a reading past its time limit is stopped, fails and is not counted; the job run again does nothing', async () => {
    const id = await upload('fail-blurry-01.jpg') // pages are ready, nothing counted yet
    let calls = 0
    let stopped = false
    setExtractorForTests({
      extract: (input) =>
        new Promise((_, reject) => {
          calls++
          input.signal?.addEventListener('abort', () => {
            stopped = true
            reject(input.signal?.reason)
          })
        }),
    })
    await owner.post(`/api/v1/review/${id}/retry`)
    const [job] = await claimJobs('slow-worker', 1)
    expect(await runJob(job!, 150)).toBe('retry')
    for (let i = 0; i < 40 && (await review(id)).body.status === 'processing'; i++) await Bun.sleep(25)
    expect(stopped).toBe(true)
    const r = await review(id)
    expect(r.body).toMatchObject({ status: 'failed', failureReason: 'timeout' })
    expect((await owner.get<UsageDto>('/api/v1/family/usage')).body.aiUploads).toBe(0)
    await new Client().post('/api/__test/clock', { advanceMs: 31_000 })
    await runJobs()
    expect(calls).toBe(1)
    expect((await review(id)).body.status).toBe('failed')
    expect((await owner.get<UsageDto>('/api/v1/family/usage')).body.aiUploads).toBe(0)
  })

  test('a reading counted by a worker that died is counted once when the job runs again', async () => {
    const usage = { inputTokens: 0, outputTokens: 0, model: 'fake', provider: 'fake' as const }
    const aiUploads = async () => (await owner.get<UsageDto>('/api/v1/family/usage')).body.aiUploads
    const killedAfterCounting = async () => {
      setExtractorForTests(null)
      const id = await upload('fail-blurry-01.jpg') // pages are ready, nothing counted yet
      await owner.post(`/api/v1/review/${id}/retry`)
      await takeQuota(fam.familyId, 'ai_uploads')
      await sql()`update records set extraction_meta = extraction_meta || '{"charged":true}'::jsonb where id = ${id}`
      return id
    }
    // the second run reads it: still one reading counted, and the mark is gone
    const read = await killedAfterCounting()
    setExtractorForTests({ extract: async () => ({ result: emptyExtraction('other'), usage }) })
    expect(await aiUploads()).toBe(1)
    await runJobs()
    expect((await review(read)).body.status).toBe('needs_review')
    expect(await aiUploads()).toBe(1)
    const [meta] = await sql()<
      { m: Record<string, unknown> }[]
    >`select extraction_meta as m from records where id = ${read}`
    expect(meta?.m.charged).toBeUndefined()
    // the second run fails: the reading counted by the first is given back
    const failed = await killedAfterCounting()
    expect(await aiUploads()).toBe(2)
    await runJobs()
    expect((await review(failed)).body.status).toBe('failed')
    expect(await aiUploads()).toBe(1)
    // no run ever finishes it: the hourly clean-up gives it back
    const lost = await killedAfterCounting()
    await sql()`delete from jobs`
    expect(await aiUploads()).toBe(2)
    await new Client().post('/api/__test/clock', { advanceMs: 2 * 3_600_000 })
    expect(await failStaleUploads()).toBe(1)
    expect((await review(lost)).body.status).toBe('failed')
    expect(await aiUploads()).toBe(1)
  })

  test('save without details → file_only', async () => {
    const id = await upload('bill-popular-01.jpg')
    await owner.post(`/api/v1/review/${id}/file-only`)
    expect((await owner.get<RecordDetailDto>(`/api/v1/records/${id}`)).body.status).toBe('file_only')
  })

  test('quota 19/20: first upload extracted, second file_only', async () => {
    await seed('quota_almost_full')
    const a = await upload('rx-printed-01.jpg')
    const b = await upload('lab-cbc-01.jpg')
    expect((await review(a)).body.status).toBe('needs_review')
    const rb = await owner.get<RecordDetailDto>(`/api/v1/records/${b}`)
    expect(rb.body.status).toBe('file_only')
    expect(rb.body.extractionMeta?.reason).toBe('quota_exhausted')
  })

  test('push sink receives a coalesced "ready to check" for the uploader', async () => {
    await upload('rx-printed-01.jpg')
    await upload('lab-cbc-01.jpg')
    const n = await new Client().get<{ notifications: { payload: { body: string; url: string } }[] }>(
      `/api/__test/notifications?userId=${fam.members.bipul.userId}`,
    )
    expect(n.body.notifications).toHaveLength(1)
    expect(n.body.notifications[0]?.payload.url).toBe('/app/review')
    expect(n.body.notifications[0]?.payload.body).toContain('২')
  })

  test('only editors can see a draft; drafts hidden from timeline', async () => {
    const id = await upload('rx-printed-01.jpg', fam.members.ammu.memberId)
    const abbu = await loginAs('01711000003')
    expect((await abbu.get(`/api/v1/review/${id}`)).status).toBe(403)
    expect((await owner.get<{ items: { id: string }[] }>('/api/v1/records')).body.items.some((i) => i.id === id)).toBe(
      false,
    )
    expect(errCode(await abbu.post(`/api/v1/review/${id}/confirm`, { type: 'other', recordDate: '2026-11-01' }))).toBe(
      'FORBIDDEN',
    )
  })
})
