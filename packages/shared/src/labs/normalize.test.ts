import { describe, expect, test } from 'bun:test'
import seed from '../../../db/seed-data/lab-tests.json'
import {
  type CatalogTest,
  computeFlag,
  convert,
  matchTest,
  normalizeLab,
  normalizeUnit,
  parseNumber,
  trigramSimilarity,
} from './normalize'

const catalog: CatalogTest[] = (
  seed as {
    tests: {
      code: string
      name_en: string
      category: string
      aliases: string[]
      canonical_unit: string
      conversions: { from: string; factor: number; offset: number }[]
      value_type: 'numeric' | 'qualitative'
    }[]
  }
).tests.map((t) => ({
  id: t.code,
  code: t.code,
  nameEn: t.name_en,
  category: t.category,
  aliases: t.aliases,
  canonicalUnit: t.canonical_unit,
  conversions: t.conversions,
  valueType: t.value_type,
}))
const code = (raw: string, panel?: string) => matchTest(raw, panel, catalog)?.code ?? null

describe('matchTest', () => {
  test.each([
    ['FBS', null, 'glucose_fasting'],
    ['Fasting Blood Sugar', null, 'glucose_fasting'],
    ['Glucose (Fasting)', null, 'glucose_fasting'],
    ['fasting blood sugar', null, 'glucose_fasting'],
    ['RBS', null, 'glucose_random'],
    ['HbA1c', null, 'hba1c'],
    ['Hb A1c', null, 'hba1c'],
    ['S. Creatinine', null, 'creatinine'],
    ['Serum Creatinine', 'RFT', 'creatinine'],
    ['SGPT', 'LFT', 'alt'],
    ['TC', 'CBC', 'wbc'],
    ['TC', 'Complete Blood Count', 'wbc'],
    ['TC', 'Lipid Profile', 'chol_total'],
    ['Total Count (TC)', 'CBC', 'wbc'],
    ['N', 'CBC', 'neutrophils'],
    ['L', 'CBC', 'lymphocytes'],
    ['E', 'CBC', 'eosinophils'],
    ['Haemoglobin', 'CBC', 'hemoglobin'],
    ['Platelet Count', 'CBC', 'platelets'],
    ['TSH', null, 'tsh'],
    ['Vitamin D', null, 'vit_d'],
    ['Triglyceride', 'Lipid Profile', 'triglycerides'],
    ['Dengue NS1 Antigen', null, 'dengue_ns1'],
  ] as const)('%s (%s) → %s', (raw, panel, expected) => {
    expect(code(raw, panel ?? undefined)).toBe(expected)
  })
  test.each([
    ['N', null],
    ['L', 'Lipid Profile'],
    ['TC', null],
    ['Unknown Marker XYZ', null],
    ['', null],
  ] as const)('%s (%s) is unmapped', (raw, panel) => {
    expect(code(raw, panel ?? undefined)).toBeNull()
  })
  test('fuzzy match with typo', () => {
    expect(code('Fasting Blod Sugar')).toBe('glucose_fasting')
    expect(trigramSimilarity('creatinine', 'creatinine')).toBe(1)
  })
})

describe('units & conversion', () => {
  test.each([
    ['mg/dl', 'mg/dL'],
    ['mg %', 'mg/dL'],
    ['mmol/l', 'mmol/L'],
    ['/cumm', '/µL'],
    ['cells/cmm', '/µL'],
    ['/mm3', '/µL'],
    ['lakh/cumm', 'lakh/µL'],
    ['umol/L', 'µmol/L'],
    ['micromol/L', 'µmol/L'],
    ['uIU/mL', 'µIU/mL'],
    ['gm/dl', 'g/dL'],
    ['', null],
  ] as const)('%s → %s', (a, b) => expect(normalizeUnit(a)).toBe(b))

  const fbs = catalog.find((t) => t.code === 'glucose_fasting') as CatalogTest
  const wbc = catalog.find((t) => t.code === 'wbc') as CatalogTest
  const plt = catalog.find((t) => t.code === 'platelets') as CatalogTest
  const hba1c = catalog.find((t) => t.code === 'hba1c') as CatalogTest
  test('glucose mg/dL → mmol/L', () => expect(convert(146, 'mg/dl', fbs)).toBeCloseTo(8.1, 1))
  test('canonical unit unchanged', () => expect(convert(8.2, 'mmol/L', fbs)).toBe(8.2))
  test('wbc /cumm → ×10³/µL', () => expect(convert(9800, '/cumm', wbc)).toBe(9.8))
  test('platelets lakh → ×10³/µL', () => expect(convert(2.5, 'lakh/cumm', plt)).toBe(250))
  test('HbA1c mmol/mol → %', () => expect(convert(62, 'mmol/mol', hba1c)).toBeCloseTo(7.82, 1))
  test('unknown unit → null', () => expect(convert(5, 'furlongs', fbs)).toBeNull())
  test('numbers', () => {
    expect(parseNumber('9,800')).toBe(9800)
    expect(parseNumber('< 0.5')).toBe(0.5)
    expect(parseNumber('৭.৮')).toBe(7.8)
    expect(parseNumber('Nil')).toBeNull()
  })
})

describe('flags', () => {
  test('printed flags win', () => {
    expect(computeFlag(5, 4, 6, 'H')).toBe('high')
    expect(computeFlag(5, 4, 6, '↓')).toBe('low')
  })
  test('range comparison', () => {
    expect(computeFlag(7.8, 4, 6, null)).toBe('high')
    expect(computeFlag(3, 4, 6, null)).toBe('low')
    expect(computeFlag(5, 4, 6, null)).toBe('normal')
    expect(computeFlag(212, null, 200, null)).toBe('high')
  })
  test('no range → unknown (never invented)', () => expect(computeFlag(5, null, null, null)).toBe('unknown'))
  test('qualitative positive', () => expect(computeFlag(null, null, null, 'Positive')).toBe('abnormal'))
})

describe('normalizeLab', () => {
  test('FBS mg/dl converts value and range', () => {
    const r = normalizeLab(
      { rawName: 'Fasting Blood Sugar', valueText: '146', unit: 'mg/dl', refLow: 70, refHigh: 110, flagText: 'H' },
      catalog,
    )
    expect(r.testCode).toBe('glucose_fasting')
    expect(r.valueCanonical).toBeCloseTo(8.1, 1)
    expect(r.refHighCanonical).toBeCloseTo(6.1, 1)
    expect(r.flag).toBe('high')
  })
  test('unknown unit keeps raw value, no canonical', () => {
    const r = normalizeLab({ rawName: 'HbA1c', valueText: '7.8', unit: 'weird' }, catalog)
    expect(r.valueNum).toBe(7.8)
    expect(r.valueCanonical).toBeNull()
    expect(r.unitRecognised).toBe(false)
  })
  test('unmapped test still keeps number and flag', () => {
    const r = normalizeLab({ rawName: 'Mystery', valueText: '3', refLow: 1, refHigh: 2 }, catalog)
    expect(r.testId).toBeNull()
    expect(r.flag).toBe('high')
  })
})
