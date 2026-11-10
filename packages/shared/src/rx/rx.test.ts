import { describe, expect, test } from 'bun:test'
import { checkAllergies, genericParts } from './allergy'
import {
  formFromWord,
  normalizeDrugText,
  numbersAgree,
  parseMedicineName,
  sameStrength,
  strengthNumbers,
  timingFromText,
} from './tables'

describe('form words', () => {
  test.each([
    ['Tab.', 'tablet'],
    ['tab', 'tablet'],
    ['ট্যাব', 'tablet'],
    ['Cap.', 'capsule'],
    ['ক্যাপ', 'capsule'],
    ['Syp', 'syrup'],
    ['সিরাপ', 'syrup'],
    ['Susp.', 'suspension'],
    ['Inj.', 'injection'],
    ['ইনজ', 'injection'],
    ['drops', 'drops'],
    ['Oint', 'ointment'],
    ['Seclo', null],
  ] as const)('%s → %s', (w, f) => expect(formFromWord(w)).toBe(f))
})

describe('timing words', () => {
  test.each([
    ['খাবারের আগে', 'before_meal'],
    ['ভরা পেটে নয়', 'before_meal'],
    ['খালি পেটে', 'empty_stomach'],
    ['খাবারের পরে', 'after_meal'],
    ['রাতে শোবার আগে', 'bedtime'],
    ['a/c', 'before_meal'],
    ['p/c', 'after_meal'],
    ['h/s', 'bedtime'],
    ['after meal', 'after_meal'],
    ['', null],
  ] as const)('%s → %s', (t, x) => expect(timingFromText(t)).toBe(x))
})

describe('normalizeDrugText', () => {
  test.each([
    ['Tab. Seclo 20 mg', 'seclo', '20 mg', 'tablet'],
    ['Cap. Moxacil 500mg 1+1+1', 'moxacil', '500mg', 'capsule'],
    ['Napa Extra', 'napa extra', null, null],
    ['Syp. Napa 120 mg/5 ml', 'napa', '120 mg/5 ml', 'syrup'],
    ['ট্যাব নাপা ৫০০ মি.গ্রা.', 'নাপা মি.গ্রা.', null, 'tablet'],
    ['Fexo 120', 'fexo', null, null],
  ] as const)('%s', (raw, name, strength, form) => {
    expect(normalizeDrugText(raw)).toEqual({ name, strength, form })
  })
  test('strength compare', () => {
    expect(sameStrength('20 mg', '20mg')).toBe(true)
    expect(sameStrength('20 mg', '40 mg')).toBe(false)
    expect(sameStrength(null, '40 mg')).toBe(true)
  })
})

describe('allergy check', () => {
  const med = (generic: string | null, rawText = generic ?? '') => ({ label: rawText, generic, rawText })
  test('penicillin allergy + amoxicillin → class hit', () => {
    expect(checkAllergies([{ name: 'Penicillin' }], [med('Amoxicillin', 'Moxacil 500')])).toEqual([
      { allergy: 'Penicillin', medicine: 'Moxacil 500', via: 'class', className: 'penicillin' },
    ])
  })
  test('Bangla allergy name', () => {
    expect(checkAllergies([{ name: 'পেনিসিলিন' }], [med('Amoxicillin + Clavulanic Acid')])).toHaveLength(1)
  })
  test('direct generic match and combination split', () => {
    expect(checkAllergies([{ name: 'Paracetamol' }], [med('Paracetamol + Caffeine', 'Napa Extra')])[0]?.via).toBe(
      'direct',
    )
  })
  test('allergy to one NSAID warns about another NSAID', () => {
    expect(checkAllergies([{ name: 'Ibuprofen' }], [med('Ketorolac Tromethamine', 'Rolac 10')])[0]).toMatchObject({
      via: 'class',
      className: 'nsaid',
    })
  })
  test('raw text match when generic unknown', () => {
    expect(checkAllergies([{ name: 'Penicillin' }], [med(null, 'Cap. Amoxicillin 500')])).toHaveLength(1)
  })
  test('no false positives', () => {
    expect(checkAllergies([{ name: 'Penicillin' }], [med('Omeprazole', 'Seclo 20')])).toEqual([])
    expect(checkAllergies([{ name: 'Sulfa' }], [med('Paracetamol')])).toEqual([])
  })
  test('generic parts', () =>
    expect(genericParts('Amoxicillin + Clavulanic Acid')).toEqual([
      'amoxicillin + clavulanic acid',
      'amoxicillin',
      'clavulanic acid',
    ]))
})

describe('parseMedicineName (lines as doctors write them)', () => {
  test.each([
    ['MIXTARD-30', 'mixtard', 'mixtard 30', [30]],
    ['ERTUMET 2.5/500', 'ertumet', 'ertumet 2.5', [2.5, 500]],
    ['ABECAB 5/20MG', 'abecab', 'abecab 5', [5, 20]],
    ['REELIFE DS 25+10MG', 'reelife ds', 'reelife ds 25', [25, 10]],
    ['DECAREN 100 MG', 'decaren', 'decaren 100', [100]],
    ['MIXTARD 30/70 U100', 'mixtard', 'mixtard 30', [30, 70, 100]],
    ['Levocar 330', 'levocar', 'levocar 330', [330]],
    ['CARDI-Q 50', 'cardi-q', 'cardi-q 50', [50]],
    ['Napa Extra', 'napa extra', null, []],
    ['Syp. Napa 120 mg/5 ml', 'napa', 'napa 120', [120, 5]],
  ])('%s', (raw, name, nameWithNumber, numbers) => {
    expect(parseMedicineName(raw)).toMatchObject({ name, nameWithNumber, numbers })
  })
  test('dose patterns and durations are not strengths', () => {
    expect(parseMedicineName('Tab. Seclo 20 mg ১+০+১ খাবারের আগে — ১৪ দিন')).toEqual({
      name: 'seclo',
      nameWithNumber: 'seclo 20',
      numbers: [20],
      form: 'tablet',
    })
    expect(parseMedicineName('Tab. Napa 500 mg 1+1+1 — 3 days').numbers).toEqual([500])
  })
  test('written numbers fit a strength in order', () => {
    expect(strengthNumbers('30%+70% in 100 IU/ml')).toEqual([30, 70, 100])
    expect(numbersAgree([5, 50], strengthNumbers('5 mg+50 mg'))).toBe(true)
    expect(numbersAgree([5, 50], strengthNumbers('5 mg+25 mg'))).toBe(false)
    expect(numbersAgree([30, 70, 100], [30, ...strengthNumbers('30%+70% in 100 IU/ml')])).toBe(true)
    expect(numbersAgree([30, 70, 100], [30, ...strengthNumbers('30%+70% in 40 IU/ml')])).toBe(false)
    expect(numbersAgree([330], strengthNumbers('500 mg/5 ml'))).toBe(false)
  })
})
