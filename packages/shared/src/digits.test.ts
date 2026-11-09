import { describe, expect, test } from 'bun:test'
import { localizeDigits, toBanglaDigits, toLatinDigits } from './digits'

describe('digits', () => {
  test('bangla to latin', () => {
    expect(toLatinDigits('০১৭১১-০০০০০১')).toBe('01711-000001')
    expect(toLatinDigits('abc ৯')).toBe('abc 9')
  })
  test('latin to bangla', () => {
    expect(toBanglaDigits('2026')).toBe('২০২৬')
    expect(toBanglaDigits(1490)).toBe('১৪৯০')
  })
  test('localize', () => {
    expect(localizeDigits('12', 'bn')).toBe('১২')
    expect(localizeDigits('১২', 'en')).toBe('12')
  })
})
