import { describe, expect, test } from 'bun:test'
import { decideType, lowConfidenceList, patientNameMismatch, validateDocDate } from './post'

describe('decideType', () => {
  test('hint wins by default', () =>
    expect(decideType('prescription', 'other', 0.7)).toEqual({ type: 'prescription', overridden: false }))
  test('confident model overrides hint', () =>
    expect(decideType('prescription', 'test_report', 0.95)).toEqual({ type: 'test_report', overridden: true }))
  test('no hint → model', () => expect(decideType(null, 'bill', 0.5)).toEqual({ type: 'bill', overridden: false }))
})

describe('validateDocDate', () => {
  test.each([
    ['2026-11-05', '2026-11-05'],
    ['2026-11-10', null],
    ['1970-01-01', null],
    ['2026-02-30', null],
    [null, null],
  ] as const)('%s', (d, out) => expect(validateDocDate(d, '2026-11-09')).toBe(out))
})

describe('patientNameMismatch', () => {
  test('same person, honorifics ignored', () =>
    expect(patientNameMismatch('Md. Abdul Karim', ['Abbu', 'Abdul Karim'])).toBe(false))
  test('display nickname alone → mismatch (informational)', () =>
    expect(patientNameMismatch('Rahima Begum', ['Ammu'])).toBe(true))
  test('different person', () => expect(patientNameMismatch('Rahima Begum', ['Bipul', 'Bipul Hasan'])).toBe(true))
  test('missing name → no banner', () => expect(patientNameMismatch(null, ['Bipul'])).toBe(false))
  test('typo tolerated', () => expect(patientNameMismatch('Bipul Hasaan', ['Bipul Hasan'])).toBe(false))
})

describe('lowConfidenceList', () => {
  test('collects low fields, low medicines, unmatched and close-matched medicines and low tests', () => {
    const r = lowConfidenceList({
      fieldConfidence: [
        { path: 'documentDate', confidence: 0.6 },
        { path: 'doctor.name', confidence: 0.9 },
      ],
      medicines: [
        { confidence: 0.93, matched: true },
        { confidence: 0.68, matched: true },
        { confidence: 0.9, matched: false },
        { confidence: 0.95, matched: true, close: true },
      ],
      tests: [{ confidence: 0.7 }],
      dateMissing: false,
    })
    expect(r.map((x) => `${x.kind}:${x.path}`)).toEqual([
      'field:documentDate',
      'medicine:medicines.1',
      'unmatched:medicines.2',
      'close:medicines.3',
      'test:tests.0',
    ])
  })
  test('missing date is flagged', () => {
    expect(lowConfidenceList({ fieldConfidence: [], medicines: [], tests: [], dateMissing: true })[0]?.path).toBe(
      'documentDate',
    )
  })
})
