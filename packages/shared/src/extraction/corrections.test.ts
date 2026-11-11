import { describe, expect, test } from 'bun:test'
import type { DraftMedicine, DraftTest, ReviewDraft } from '../types/review'
import { alignRows, type Confirmed, compareReview } from './corrections'

const med = (rawText: string, over: Partial<DraftMedicine> = {}): DraftMedicine => ({
  rawText,
  drugId: null,
  brand: rawText.split(' ')[0] ?? null,
  generic: null,
  strength: null,
  form: null,
  dosePattern: '1+0+1',
  timing: 'after_meal',
  durationDays: 7,
  isContinuing: false,
  instructions: null,
  confidence: 0.9,
  matched: false,
  suggestions: [],
  ...over,
})
const lab = (rawName: string, valueText: string, unit: string | null = 'mg/dL'): DraftTest => ({
  rawName,
  panel: null,
  valueText,
  valueNumber: null,
  unit,
  refLow: null,
  refHigh: null,
  refText: null,
  flagText: null,
  confidence: 0.9,
  testCode: null,
  testName: null,
  flag: 'unknown',
  unitRecognised: true,
})
const draft = (over: Partial<ReviewDraft> = {}): ReviewDraft => ({
  type: 'prescription',
  typeOverridden: false,
  modelType: 'prescription',
  recordDate: '2026-11-05',
  documentDateRaw: null,
  title: 'Dr. Rahman',
  patientName: null,
  doctorName: 'Dr. Rahman',
  doctorSpecialty: null,
  facilityName: null,
  doctorMatch: null,
  facilityMatch: null,
  complaints: ['fever'],
  diagnoses: [],
  advisedTests: [],
  followUpText: null,
  followUpDays: 7,
  followUpDate: null,
  medicines: [],
  tests: [],
  bill: null,
  summary: null,
  fieldConfidence: {},
  checks: [],
  warnings: { nameMismatch: null, allergies: [], unreadable: [], pagesNotRead: 0 },
  ...over,
})
const confirmedFrom = (d: ReviewDraft, over: Partial<Confirmed['details']> = {}): Confirmed => ({
  type: d.type,
  recordDate: d.recordDate ?? '',
  details: {
    doctorName: d.doctorName,
    facilityName: d.facilityName,
    complaints: d.complaints,
    diagnoses: d.diagnoses,
    followUpDays: d.followUpDays,
    followUpDate: d.followUpDate,
    followUpText: d.followUpText,
    medicines: d.medicines,
    tests: d.tests,
    bill: d.bill,
    ...over,
  },
})

describe('alignRows', () => {
  const eq = (x: string, y: string) => (x === y ? 0 : x[0] === y[0] ? 0.9 : 2.2)
  test('edited rows stay paired; removed and added rows are counted', () => {
    expect(alignRows(['a', 'b', 'c'], ['a', 'bx', 'c'], eq)).toEqual({
      pairs: [
        ['a', 'a'],
        ['b', 'bx'],
        ['c', 'c'],
      ],
      removed: 0,
      added: 0,
    })
    const r = alignRows(['a', 'b', 'c'], ['a', 'c', 'd'], eq)
    expect(r.removed).toBe(1)
    expect(r.added).toBe(1)
    expect(r.pairs).toEqual([
      ['a', 'a'],
      ['c', 'c'],
    ])
  })
  test('empty sides', () => {
    expect(alignRows([], ['a'], eq)).toEqual({ pairs: [], removed: 0, added: 1 })
    expect(alignRows(['a'], [], eq)).toEqual({ pairs: [], removed: 1, added: 0 })
  })
})

describe('compareReview', () => {
  test('confirmed as read: nothing changed', () => {
    const d = draft({ medicines: [med('Seclo 20 mg'), med('Napa 500 mg')], tests: [lab('FBS', '8.2')] })
    const c = compareReview(d, confirmedFrom(d))
    for (const t of Object.values(c)) expect(t.changed).toBe(0)
    expect(c.medicineName.total).toBe(2)
    expect(c.testValue.total).toBe(1)
    expect(c.billTotal.total).toBe(0)
  })

  test('case, spacing and Bangla digits are not changes', () => {
    const d = draft({ medicines: [med('Seclo', { dosePattern: '১+০+১' })] })
    const c = compareReview(
      d,
      confirmedFrom(d, { doctorName: '  dr.  rahman ', medicines: [med('seclo', { brand: 'SECLO' })] }),
    )
    expect(c.doctor.changed).toBe(0)
    expect(c.medicineDose.changed).toBe(0)
    expect(c.medicineName.changed).toBe(0)
  })

  test('each corrected part is counted once, against what the AI gave', () => {
    const d = draft({
      medicines: [med('Fexo 120', { secondLook: true, drugId: 'd1' }), med('Napa 500'), med('Xyzolin 10')],
      tests: [lab('HbA1c', '7.8', '%'), lab('FBS', '8.2')],
    })
    const c = compareReview(d, {
      type: 'prescription',
      recordDate: '2026-11-06',
      details: {
        ...confirmedFrom(d).details,
        medicines: [
          med('Fexofast 120', { drugId: 'd2' }),
          med('Napa 500', { dosePattern: '1+1+1', isContinuing: true }),
          med('Ace 500'),
          med('Sergel 20'),
        ],
        tests: [lab('HbA1c', '6.8', '%')],
      },
    })
    expect(c.recordDate).toEqual({ total: 1, changed: 1 })
    expect(c.type.changed).toBe(0)
    expect(c.medicineName).toEqual({ total: 3, changed: 2 })
    expect(c.secondLookName).toEqual({ total: 1, changed: 1 })
    expect(c.medicineDose).toEqual({ total: 3, changed: 1 })
    expect(c.medicineDuration).toEqual({ total: 3, changed: 1 })
    expect(c.medicineAdded).toEqual({ total: 4, changed: 1 })
    expect(c.medicineRemoved).toEqual({ total: 3, changed: 0 })
    expect(c.testValue).toEqual({ total: 1, changed: 1 })
    expect(c.testRemoved).toEqual({ total: 2, changed: 1 })
  })

  test('bills: total and items', () => {
    const bill = {
      vendor: 'Popular',
      items: [{ description: 'CBC', amount: 400, category: 'tests' as const }],
      total: 400,
    }
    const d = draft({ type: 'bill', bill })
    const c = compareReview(d, confirmedFrom(d, { bill: { items: [{ description: 'CBC', amount: 450 }], total: 450 } }))
    expect(c.billTotal).toEqual({ total: 1, changed: 1 })
    expect(c.billItems).toEqual({ total: 1, changed: 1 })
  })

  test('the result holds counts only', () => {
    const d = draft({ medicines: [med('Seclo 20 mg')] })
    expect(JSON.stringify(compareReview(d, confirmedFrom(d)))).not.toMatch(/Seclo|Rahman|fever/i)
  })
})
