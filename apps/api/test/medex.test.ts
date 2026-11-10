import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { drugs } from '@jotno/db/schema/reference'
import { eq } from 'drizzle-orm'
import { db } from '../src/db'
import { matchDrug } from '../src/services/drug-match'
import {
  clearMedexCache,
  findOnMedex,
  medexEnabled,
  parseMedexBrand,
  parseMedexSearch,
  sameBrand,
  setMedexFetch,
} from '../src/services/medex'
import { resetAll } from './helpers'

const page = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')
const SEARCH = page('medex-search.html')
const BRAND = page('medex-brand.html')

beforeAll(async () => {
  await resetAll()
})
afterAll(async () => {
  setMedexFetch(null)
  await db().delete(drugs).where(eq(drugs.source, 'medex'))
})

describe('MedEx lookup', () => {
  test('is off in tests unless a stub is given, so the real site is never called', async () => {
    expect(medexEnabled()).toBe(false)
    expect(await findOnMedex('ertumet')).toBe(0)
  })

  test('reads brand results from a search page and the fields from a brand page', () => {
    const hits = parseMedexSearch(SEARCH)
    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0]?.title).toMatch(/^ErtuMet 2\.5 mg\+500 mg \(Tablet\)$/)
    expect(hits.every((h) => h.url.includes('/brands/'))).toBe(true)
    expect(parseMedexBrand('39726', BRAND)).toMatchObject({
      brandName: 'ErtuMet',
      genericName: 'Ertugliflozin + Metformin',
      strength: '2.5 mg+500 mg',
      form: 'tablet',
    })
    expect(parseMedexBrand('34181', page('medex-brand-priced.html'))).toMatchObject({
      brandName: 'Decaren',
      strength: '100 mg',
      unitPrice: 45,
    })
  })

  test('only the same brand is saved, give or take a letter', () => {
    expect(sameBrand('ertumet', 'ErtuMet 2.5 mg+500 mg (Tablet)')).toBe(true)
    expect(sameBrand('cardi-q', 'Cardicam 5 mg (Tablet)')).toBe(false)
    expect(sameBrand('decaren', 'Coxidant 100 mg (Capsule)')).toBe(false)
  })

  test('a medicine missing from the list is found, saved unverified, and then matches', async () => {
    clearMedexCache()
    const asked: string[] = []
    setMedexFetch(async (url) => {
      asked.push(url)
      return new Response(url.includes('/search') ? SEARCH : BRAND)
    })
    expect(
      (await matchDrug({ rawText: 'ERTUMET 2.5/500', brand: 'ERTUMET 2.5/500', genericGuess: null, strength: null }))
        .match,
    ).toBeNull()
    expect(await findOnMedex('ertumet')).toBeGreaterThan(0)
    // only the medicine name went out
    expect(asked[0]).toBe('https://medex.com.bd/search?search=ertumet')
    const [row] = await db().select().from(drugs).where(eq(drugs.source, 'medex')).limit(1)
    expect(row).toMatchObject({ brandName: 'ErtuMet', verified: false })
    const r = await matchDrug({
      rawText: 'ERTUMET 2.5/500',
      brand: 'ERTUMET 2.5/500',
      genericGuess: null,
      strength: null,
    })
    expect(r.match).toMatchObject({ brandName: 'ErtuMet', strength: '2.5 mg+500 mg' })
    // the same name is not looked up again the same day
    asked.length = 0
    expect(await findOnMedex('ertumet')).toBe(0)
    expect(asked).toEqual([])
  })
})
