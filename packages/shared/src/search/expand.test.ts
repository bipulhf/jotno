import { describe, expect, test } from 'bun:test'
import { expandQuery } from './expand'

describe('expandQuery', () => {
  test('romanised Bangla: question words go, possessives are stripped', () => {
    const t = expandQuery('ammur sugar koto')
    expect(t).toEqual(expect.arrayContaining(['ammur', 'ammu', 'sugar']))
    expect(t).not.toContain('koto')
  })

  test('Bangla: question words go, words for record parts are added', () => {
    const t = expandQuery('আম্মুর শেষ রিপোর্ট কবে')
    expect(t).toEqual(expect.arrayContaining(['আম্মু', 'রিপোর্ট', 'report']))
    expect(t).not.toContain('শেষ')
    expect(t).not.toContain('কবে')
  })

  test('English questions keep the medical words', () => {
    expect(expandQuery("What was dad's HbA1c?")).toEqual(['dad', 'hba1c'])
  })

  test('loan words and symptoms map to how records are written', () => {
    expect(expandQuery('abbur oshudh')).toEqual(expect.arrayContaining(['abbu', 'medicines']))
    expect(expandQuery('jor er oshudh')).toEqual(expect.arrayContaining(['fever', 'medicines']))
    expect(expandQuery('সুগার')).toEqual(expect.arrayContaining(['সুগার', 'sugar']))
  })

  test('only question words → nothing to search for', () => {
    expect(expandQuery('koto ki kobe')).toEqual([])
  })

  test('drug strengths keep their dot; Bangla digits become Latin', () => {
    expect(expandQuery('napa ৫০০')).toEqual(['napa', '500'])
    expect(expandQuery('Seclo 2.5')).toContain('2.5')
  })
})
