import { describe, expect, test } from 'bun:test'
import { parseCsv, parseDrugCsv } from './csv'

describe('csv', () => {
  test('quoted fields and escaped quotes', () => {
    expect(parseCsv('a,"b,c","d ""e"""\r\n1,2,3\n')).toEqual([
      ['a', 'b,c', 'd "e"'],
      ['1', '2', '3'],
    ])
  })
  test('drug csv with an invalid row', () => {
    const r = parseDrugCsv(
      'brand_name,generic_name,strength,form,manufacturer,aliases,verified,source\nNapa,Paracetamol,500 mg,tablet,,নাপা|napa 500,false,x\n,Missing,,,,,,\nAce,Paracetamol,,,,,maybe,\n',
    )
    expect(r.rows).toHaveLength(1)
    expect(r.rows[0]).toMatchObject({ brandName: 'Napa', aliases: ['নাপা', 'napa 500'], verified: false, source: 'x' })
    expect(r.issues.map((i) => i.line)).toEqual([3, 4])
  })
  test('missing header columns', () => {
    expect(parseDrugCsv('foo,bar\n1,2').issues[0]?.message).toContain('brand_name')
  })
})
