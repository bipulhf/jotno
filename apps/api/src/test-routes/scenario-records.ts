import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { recordFiles, records } from '@jotno/db/schema/records'
import { clock } from '@jotno/shared/clock'
import { eq } from 'drizzle-orm'
import { loadActor } from '../authz/actor'
import { env } from '../config'
import { db } from '../db'
import { processUpload } from '../jobs/process-upload'
import { addRecordsToEpisode, createEpisode } from '../services/episodes'
import { createManualRecord, createPharmacyEntry, createVaccinationRecord, patchRecord } from '../services/records'
import { fileKey } from '../storage/keys'
import { putObject } from '../storage/s3'
import { seedFamilyBasic } from './scenarios'

type Lab = {
  rawName: string
  valueText: string
  unit?: string
  refLow?: number
  refHigh?: number
  panel?: string
  flagText?: string
}

/** `family_with_records` (06 §3): family_basic + ~25 confirmed records over three years. */
export async function seedFamilyWithRecords() {
  const fam = await seedFamilyBasic()
  const owner = await loadActor(fam.members.bipul.userId ?? '')
  const abbuActor = await loadActor(fam.members.abbu.userId ?? '')
  if (!owner || !abbuActor) throw new Error('actors missing')
  const m = fam.members
  const ids: Record<string, string> = {}
  const rx = (
    memberId: string,
    date: string,
    doctor: string,
    specialty: string,
    meds: {
      rawText: string
      brand?: string
      dosePattern: string
      durationDays?: number
      isContinuing?: boolean
      timing?: 'before_meal' | 'after_meal' | 'none'
    }[],
    extra: Record<string, unknown> = {},
  ) =>
    createManualRecord(owner, {
      memberId,
      type: 'prescription',
      recordDate: date,
      details: {
        doctorName: doctor,
        doctorSpecialty: specialty,
        medicines: meds.map((x) => ({ timing: 'none', isContinuing: false, ...x })),
        complaints: [],
        diagnoses: [],
        advisedTests: [],
        tests: [],
        ...extra,
      },
    } as never)
  const lab = (memberId: string, date: string, facility: string, tests: Lab[], summary?: string) =>
    createManualRecord(owner, {
      memberId,
      type: 'test_report',
      recordDate: date,
      details: {
        facilityName: facility,
        tests,
        complaints: [],
        diagnoses: [],
        advisedTests: [],
        medicines: [],
        summary: summary ?? null,
      },
    } as never)
  const bill = (
    memberId: string,
    date: string,
    vendor: string,
    items: { description: string; amount: number; category: string }[],
    claimStatus = 'none',
    reimbursedAmount: number | null = null,
  ) =>
    createManualRecord(owner, {
      memberId,
      type: 'bill',
      recordDate: date,
      details: {
        bill: { vendor, items, claimStatus, reimbursedAmount },
        complaints: [],
        diagnoses: [],
        advisedTests: [],
        medicines: [],
        tests: [],
      },
    } as never)

  // Ammu — diabetes series (mixed units), CBC, prescriptions
  const hba1c: [string, string][] = [
    ['2024-02-10', '8.9'],
    ['2024-08-14', '8.1'],
    ['2025-03-02', '7.6'],
    ['2025-10-20', '7.9'],
    ['2026-06-15', '7.2'],
    ['2026-10-28', '7.0'],
  ]
  for (const [i, [date, v]] of hba1c.entries()) {
    const fbs: Lab =
      i % 2 === 0
        ? {
            rawName: 'Fasting Blood Sugar',
            valueText: String(140 - i * 4),
            unit: 'mg/dl',
            refLow: 70,
            refHigh: 110,
            panel: 'Diabetes',
          }
        : {
            rawName: 'FBS',
            valueText: (7.9 - i * 0.2).toFixed(1),
            unit: 'mmol/L',
            refLow: 3.9,
            refHigh: 6.1,
            panel: 'Diabetes',
          }
    ids[`ammuLab${i}`] = await lab(m.ammu.memberId, date, 'Popular Diagnostic Centre', [
      { rawName: 'HbA1c', valueText: v, unit: '%', refLow: 4, refHigh: 6, panel: 'Diabetes' },
      fbs,
      {
        rawName: 'S. Creatinine',
        valueText: i === 3 ? '98' : (1.0 + i * 0.03).toFixed(2),
        unit: i === 3 ? 'µmol/L' : 'mg/dL',
        refLow: i === 3 ? 53 : 0.6,
        refHigh: i === 3 ? 106 : 1.2,
        panel: 'RFT',
      },
    ])
  }
  ids.ammuRx1 = await rx(
    m.ammu.memberId,
    '2026-10-30',
    'Dr. Shamim Ara',
    'Diabetology',
    [
      { rawText: 'Tab. Comet 500 mg', brand: 'Comet', dosePattern: '১+০+১', isContinuing: true, timing: 'after_meal' },
      { rawText: 'Tab. Camlodin 5 mg', brand: 'Camlodin', dosePattern: '০+০+১', isContinuing: true },
    ],
    { diagnoses: ['Type 2 diabetes', 'Hypertension'], followUpDays: 90 },
  )
  ids.ammuChest = await rx(
    m.ammu.memberId,
    '2025-01-12',
    'Dr. Abdur Rahman',
    'Medicine',
    [
      { rawText: 'Tab. Azithrocin 500 mg', brand: 'Azithrocin', dosePattern: '১+০+০', durationDays: 5 },
      { rawText: 'Tab. Fexo 120 mg', brand: 'Fexo', dosePattern: '0+0+1', durationDays: 7 },
    ],
    { complaints: ['Cough 10 days', 'Fever'], diagnoses: ['Lower respiratory tract infection'] },
  )
  ids.ammuDengueCbc = await lab(m.ammu.memberId, '2026-08-17', 'Square Hospital', [
    { rawName: 'Haemoglobin', valueText: '11.4', unit: 'g/dL', refLow: 12, refHigh: 15, panel: 'CBC' },
    { rawName: 'Platelet Count', valueText: '0.45', unit: 'lakh/cumm', refLow: 1.5, refHigh: 4, panel: 'CBC' },
    { rawName: 'Dengue NS1 Antigen', valueText: 'Positive', flagText: 'Positive' },
  ])
  ids.ammuDengueBill = await bill(
    m.ammu.memberId,
    '2026-08-21',
    'Square Hospital',
    [
      { description: 'Cabin (5 days)', amount: 32000, category: 'hospital' },
      { description: 'Investigations', amount: 6400, category: 'tests' },
      { description: 'Medicine', amount: 3100, category: 'medicine' },
    ],
    'claimed',
  )

  // Abbu — cardiology, ECG, private record
  ids.abbuRx = await rx(
    m.abbu.memberId,
    '2026-10-20',
    'Prof. Dr. Farhana Ahmed',
    'Cardiology',
    [
      {
        rawText: 'Tab. Osartil 50 mg',
        brand: 'Osartil',
        dosePattern: '1+0+0',
        isContinuing: true,
        timing: 'after_meal',
      },
      {
        rawText: 'Tab. Ecosprin 75 mg',
        brand: 'Ecosprin',
        dosePattern: '0+1+0',
        isContinuing: true,
        timing: 'after_meal',
      },
    ],
    { diagnoses: ['Hypertension', 'Stable angina'], advisedTests: ['Lipid profile', 'ECG'] },
  )
  ids.abbuEcg = await lab(
    m.abbu.memberId,
    '2026-09-14',
    'Labaid Cardiac Hospital',
    [{ rawName: 'ECG', valueText: 'See findings', panel: 'ECG' }],
    'Normal sinus rhythm',
  )
  await db().update(records).set({ title: 'ECG' }).where(eq(records.id, ids.abbuEcg))
  const { labResults } = await import('@jotno/db/schema/records')
  await db()
    .update(labResults)
    .set({ imagingFindings: 'Rate 78/min, regular rhythm. Normal axis. Impression: Normal sinus rhythm.' })
    .where(eq(labResults.recordId, ids.abbuEcg))
  ids.abbuLipid = await lab(m.abbu.memberId, '2025-06-03', 'Ibn Sina Diagnostic', [
    { rawName: 'Total Cholesterol', valueText: '232', unit: 'mg/dL', refHigh: 200, panel: 'Lipid Profile' },
    { rawName: 'TG', valueText: '190', unit: 'mg/dL', refHigh: 150, panel: 'Lipid Profile' },
    { rawName: 'TC', valueText: '232', unit: 'mg/dL', refHigh: 200, panel: 'Lipid Profile' },
  ])
  ids.abbuBill = await bill(
    m.abbu.memberId,
    '2026-10-20',
    'Labaid Cardiac Hospital',
    [{ description: 'Consultation fee', amount: 1500, category: 'consultation' }],
    'claimable',
  )
  ids.abbuPrivate = await createPharmacyEntry(abbuActor, {
    memberId: m.abbu.memberId,
    recordDate: '2026-11-02',
    medicines: [{ name: 'Sergel 20 mg' }],
    reasons: ['stomach'],
  } as never)
  await patchRecord(abbuActor, ids.abbuPrivate, { visibility: 'private' })

  // Bipul, Nusrat, Ayaan
  ids.bipulLab = await lab(m.bipul.memberId, '2026-11-03', 'Popular Diagnostic Centre', [
    { rawName: 'HbA1c', valueText: '5.6', unit: '%', refLow: 4, refHigh: 6 },
    { rawName: 'Vitamin D', valueText: '18', unit: 'ng/mL', refLow: 30, refHigh: 100 },
  ])
  ids.bipulBill = await bill(
    m.bipul.memberId,
    '2026-11-03',
    'Popular Diagnostic Centre',
    [
      { description: 'HbA1c', amount: 1200, category: 'tests' },
      { description: 'Vitamin D', amount: 3500, category: 'tests' },
    ],
    'reimbursed',
    4000,
  )
  ids.bipulNapa = await createPharmacyEntry(owner, {
    memberId: m.bipul.memberId,
    recordDate: '2026-11-07',
    medicines: [{ name: 'Napa Extra' }],
    reasons: ['headache'],
  } as never)
  ids.nusratCbc = await lab(m.nusrat.memberId, '2026-10-28', 'Ibn Sina Diagnostic', [
    { rawName: 'Haemoglobin', valueText: '11.2', unit: 'g/dL', refLow: 12, refHigh: 15, panel: 'CBC' },
    { rawName: 'TC', valueText: '9,800', unit: '/cumm', refLow: 4000, refHigh: 11000, panel: 'CBC' },
    { rawName: 'ESR', valueText: '28', unit: 'mm/1st hr', refLow: 0, refHigh: 20, panel: 'CBC', flagText: 'H' },
  ])
  ids.nusratRx = await rx(
    m.nusrat.memberId,
    '2026-10-29',
    'Dr. Nasrin Sultana',
    'Gynaecology',
    [{ rawText: 'Cap. Seclo 20 mg', brand: 'Seclo', dosePattern: '1+0+1', durationDays: 14, timing: 'before_meal' }],
    { diagnoses: ['Iron deficiency'] },
  )
  ids.nusratPharmacy = await createPharmacyEntry(owner, {
    memberId: m.nusrat.memberId,
    recordDate: '2024-12-01',
    medicines: [{ name: 'Alatrol' }],
    reasons: ['allergy'],
  } as never)
  ids.ayaanBcg = await createVaccinationRecord(owner, {
    memberId: m.ayaan.memberId,
    vaccineName: 'BCG',
    vaccineCode: 'BCG',
    doseNumber: 1,
    givenOn: '2026-07-10',
    place: 'Dhanmondi Upazila Health Complex',
  } as never)
  ids.ayaanNapa = await createPharmacyEntry(owner, {
    memberId: m.ayaan.memberId,
    recordDate: '2026-11-05',
    medicines: [{ name: 'Napa syrup' }],
    reasons: ['fever'],
  } as never)
  ids.ayaanBill = await bill(m.ayaan.memberId, '2026-11-05', 'Lazz Pharma', [
    { description: 'Napa syrup', amount: 35, category: 'medicine' },
  ])
  ids.other = await createManualRecord(owner, {
    memberId: m.bipul.memberId,
    type: 'other',
    recordDate: '2024-05-20',
    title: 'Fitness certificate',
    details: { summary: 'Fit for work.', complaints: [], diagnoses: [], advisedTests: [], medicines: [], tests: [] },
  } as never)

  // Episodes
  const dengue = await createEpisode(owner, {
    memberId: m.ammu.memberId,
    title: 'Dengue, Aug 2026',
    startDate: '2026-08-16',
    endDate: '2026-08-25',
    status: 'resolved',
    notes: null,
  } as never)
  await addRecordsToEpisode(owner, dengue.id, [ids.ammuDengueCbc as string, ids.ammuDengueBill as string])
  const chest = await createEpisode(owner, {
    memberId: m.ammu.memberId,
    title: 'Chest infection, Jan 2025',
    startDate: '2025-01-10',
    status: 'resolved',
    notes: null,
  } as never)
  await addRecordsToEpisode(owner, chest.id, [ids.ammuChest as string])

  // One prescription with a real scanned page so viewers have something to show
  if (env().FIXTURES_DIR) {
    const bytes = new Uint8Array(await readFile(join(env().FIXTURES_DIR, 'docs/rx-printed-01.jpg')))
    const recId = ids.abbuRx as string
    const fileId = crypto.randomUUID()
    const key = fileKey(fam.familyId, recId, fileId, 'original', 'jpg')
    await putObject(key, bytes, 'image/jpeg')
    await db().insert(recordFiles).values({
      id: fileId,
      recordId: recId,
      pageIndex: 0,
      originalName: 'rx-printed-01.jpg',
      mime: 'image/jpeg',
      originalKey: key,
      bytesTotal: bytes.length,
    })
    await db()
      .update(records)
      .set({ status: 'processing', extractionMeta: { enhanced: true } })
      .where(eq(records.id, recId))
    await processUpload({ recordId: recId, skipAi: true })
    await db()
      .update(records)
      .set({ status: 'confirmed', source: 'upload', confirmedAt: clock.now() })
      .where(eq(records.id, recId))
  }
  return { ...fam, records: ids, episodes: { dengue: dengue.id, chest: chest.id } }
}
