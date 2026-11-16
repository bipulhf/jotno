import { describe, expect, test } from 'bun:test'
import { fitResult, MAX_RESULT_CHARS } from './chat-result-fit'

const chars = (v: unknown) => JSON.stringify(v).length

describe('fitResult', () => {
  test('a result within the limit is handed over untouched', () => {
    const r = { source: 'family_records', hits: [{ recordId: 'a', title: 'Napa' }] }
    expect(fitResult(r)).toBe(r)
  })

  test('the longest list is shortened from its end until the result fits, and the result says so', () => {
    const r = {
      source: 'family_records',
      total: 123,
      recordIds: Array.from({ length: 900 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`),
      groups: [{ label: 'Ammu', total: 100 }],
    }
    const fitted = fitResult(r)
    expect(chars(fitted)).toBeLessThanOrEqual(MAX_RESULT_CHARS + 200)
    expect(fitted.truncated).toBeTruthy()
    // the first ids stay, in order; short lists and plain values are left alone
    expect(fitted.recordIds[0]).toBe(r.recordIds[0])
    expect(fitted.recordIds.length).toBeLessThan(r.recordIds.length)
    expect(fitted.recordIds).toEqual(r.recordIds.slice(0, fitted.recordIds.length))
    expect(fitted.groups).toEqual(r.groups)
    expect(fitted.total).toBe(123)
    // the caller's object is not changed
    expect(r.recordIds).toHaveLength(900)
  })

  test('lists inside lists: the one taking the most room is cut first', () => {
    const r = {
      doctors: [
        { name: 'Dr. A', visits: Array.from({ length: 400 }, (_, i) => ({ date: '2026-01-01', recordId: `r${i}` })) },
        { name: 'Dr. B', visits: [{ date: '2026-02-02', recordId: 'x' }] },
      ],
    }
    const fitted = fitResult(r, 3000)
    expect(chars(fitted)).toBeLessThanOrEqual(3200)
    expect(fitted.doctors.map((d) => d.name)).toEqual(['Dr. A', 'Dr. B'])
    expect(fitted.doctors[1]?.visits).toHaveLength(1)
    expect(fitted.doctors[0]?.visits.length).toBeLessThan(400)
  })

  test('nothing left to shorten but long text: the text is cut', () => {
    const r = { results: [{ brand: 'Napa', sideEffects: 'x'.repeat(30_000) }] }
    const fitted = fitResult(r)
    expect(chars(fitted)).toBeLessThan(MAX_RESULT_CHARS)
    expect(fitted.results[0]?.sideEffects.endsWith('…')).toBe(true)
    expect(fitted.truncated).toBeTruthy()
  })
})
