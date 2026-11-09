import { describe, expect, test } from 'bun:test'
import { e164ToLocal, formatBdPhone, isValidBdPhone, maskPhone, parseBdPhone } from './phone'

const ok = (raw: string, e164: string) => {
  const r = parseBdPhone(raw)
  expect(r).toEqual({ ok: true, e164, local: `0${e164.slice(4)}` })
}

describe('parseBdPhone', () => {
  test.each([
    ['01711000001', '+8801711000001'],
    ['+8801711000001', '+8801711000001'],
    ['8801711000001', '+8801711000001'],
    ['008801711000001', '+8801711000001'],
    ['01711-000001', '+8801711000001'],
    ['017 1100 0001', '+8801711000001'],
    ['+880 1711-000001', '+8801711000001'],
    ['(017) 11000001', '+8801711000001'],
    ['০১৭১১০০০০০১', '+8801711000001'],
    ['+৮৮০১৭১১০০০০০১', '+8801711000001'],
    ['০১৭১১-০০০০০১', '+8801711000001'],
    ['1711000001', '+8801711000001'],
    ['01311223344', '+8801311223344'],
    ['01411223344', '+8801411223344'],
    ['01511223344', '+8801511223344'],
    ['01611223344', '+8801611223344'],
    ['01811223344', '+8801811223344'],
    ['01911223344', '+8801911223344'],
  ])('%s → %s', (raw, e164) => ok(raw, e164))

  test.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['abc', 'invalid'],
    ['0171100000', 'invalid'],
    ['017110000011', 'invalid'],
    ['02711000001', 'invalid'],
    ['+447911123456', 'invalid'],
    ['01211000001', 'operator'],
    ['01011000001', 'operator'],
    ['01111000001', 'operator'],
    ['017110000O1', 'invalid'],
  ])('%s rejected (%s)', (raw, reason) => {
    expect(parseBdPhone(raw)).toEqual({ ok: false, reason: reason as 'empty' | 'invalid' | 'operator' })
  })

  test('isValid', () => {
    expect(isValidBdPhone('01711000001')).toBe(true)
    expect(isValidBdPhone('01211000001')).toBe(false)
  })
})

describe('format & mask', () => {
  test('format en', () => expect(formatBdPhone('+8801711000001')).toBe('01711-000001'))
  test('format bn', () => expect(formatBdPhone('+8801711000001', 'bn')).toBe('০১৭১১-০০০০০১'))
  test('format passthrough invalid', () => expect(formatBdPhone('123')).toBe('123'))
  test('e164 to local', () => expect(e164ToLocal('+8801711000001')).toBe('01711000001'))
  test('mask keeps last 3', () => expect(maskPhone('+8801711000001')).toBe('***001'))
  test('mask short', () => expect(maskPhone('12')).toBe('***'))
})
