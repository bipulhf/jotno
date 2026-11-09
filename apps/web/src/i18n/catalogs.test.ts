import { ERROR_CODES } from '@jotno/shared/errors'
import { describe, expect, test } from 'vitest'
import bn from './bn.json'
import en from './en.json'
import { flatten } from './format-message'

const fbn = flatten(bn)
const fen = flatten(en)

describe('translation catalogs', () => {
  test('bn and en have the same keys', () => {
    const missingInBn = Object.keys(fen).filter((k) => !(k in fbn))
    const missingInEn = Object.keys(fbn).filter((k) => !(k in fen))
    expect(missingInBn).toEqual([])
    expect(missingInEn).toEqual([])
  })
  test('no empty strings', () => {
    expect(Object.entries(fbn).filter(([, v]) => v.trim() === '')).toEqual([])
    expect(Object.entries(fen).filter(([, v]) => v.trim() === '')).toEqual([])
  })
  test('every API error code is translated', () => {
    for (const code of ERROR_CODES) {
      expect(fen[`errors.${code}`]).toBeTruthy()
      expect(fbn[`errors.${code}`]).toBeTruthy()
    }
  })
  test('no all-caps sentences in English copy (sentence case)', () => {
    const shouty = Object.entries(fen).filter(([, v]) =>
      /\b[A-Z]{4,}\b/.test(
        v.replace(/\b(JPEG|PNG|WEBP|PDF|DELETE|TrxID|HbA1c|EPI|BDT|bKash|ECG|AI|PIN|URL|QR)\b/gi, ''),
      ),
    )
    expect(shouty).toEqual([])
  })
  test('Bangla copy uses Bangla digits', () => {
    const latinDigits = Object.entries(fbn).filter(
      ([k, v]) =>
        !k.startsWith('language.') &&
        /(^|[^A-Za-z0-9])[0-9]+(?![A-Za-z])/.test(
          v.replace(/\{[^}]*\}/g, '').replace(/\b[A-Za-z]+[0-9]+[A-Za-z0-9]*\b/g, ''),
        ),
    )
    expect(latinDigits).toEqual([])
  })
})
