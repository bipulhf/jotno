import { beforeAll, describe, expect, test } from 'bun:test'
import { allowedEdits, matchDrug } from '../src/services/drug-match'
import { drugLookup, leafletOf, searchDrugs } from '../src/services/drugs'
import { resetAll } from './helpers'

beforeAll(async () => {
  await resetAll()
})

const line = (rawText: string, brand: string | null, strength: string | null, genericGuess: string | null = null) =>
  matchDrug({ rawText, brand, strength, genericGuess })

describe('close medicine name matching', () => {
  test('an exact name is picked as before, not marked close', async () => {
    const r = await line('Tab. Seclo 20 mg', 'Seclo', '20 mg')
    expect(r.match?.brandName).toBe('Seclo')
    expect(r.close).toBe(false)
  })

  test('a name misread by one letter is picked when the strength agrees, and marked close', async () => {
    for (const brand of ['Secl0', 'Seklo', 'Osartill']) {
      const r = await line(`Tab. ${brand}`, brand, brand === 'Osartill' ? '50 mg' : '20 mg')
      expect(r.match, brand).not.toBeNull()
      expect(r.close, brand).toBe(true)
    }
    expect((await line('Tab. Secl0 20 mg', 'Secl0', '20 mg')).match?.brandName).toBe('Seclo')
  })

  test('the generic name can back up a close match when there is no strength', async () => {
    const r = await line('Tab. Fexa', 'Fexa', null, 'Fexofenadine')
    expect(r.match?.brandName).toBe('Fexo')
    expect(r.close).toBe(true)
  })

  test('a close name alone, with nothing else agreeing, is only suggested', async () => {
    const r = await line('Tab. Secl0', 'Secl0', null)
    expect(r.match).toBeNull()
    expect(r.suggestions[0]?.brandName).toBe('Seclo')
  })

  test('a wrong strength or a different first letter is never picked', async () => {
    expect((await line('Tab. Secl0 40 mg', 'Secl0', '40 mg')).match).toBeNull()
    expect((await line('Tab. Xeclo 20 mg', 'Xeclo', '20 mg')).match).toBeNull()
  })

  test('a brand found only in part of the line is suggested, never picked', async () => {
    // "Seclo Max" is not in the register: plain Seclo is a different product, so it is only offered
    const r = await line('Cap. Seclo Max 20 mg', 'Seclo Max', '20 mg')
    expect(r.match).toBeNull()
    expect(r.suggestions.some((d) => d.brandName === 'Seclo')).toBe(true)
  })

  test('strengths written the way doctors write them pick the right product', async () => {
    const extra = await line('NAPA EXTRA 500/65', 'NAPA EXTRA 500/65', null)
    expect(extra.match?.brandName).toBe('Napa Extra')
    const napa = await line('NAPA 500', 'NAPA 500', null)
    expect(napa.match).toMatchObject({ brandName: 'Napa', strength: '500 mg' })
    expect(napa.close).toBe(false)
  })

  test('a brand with several strengths and none written is picked but marked to check', async () => {
    const r = await line('Napa', 'Napa', null)
    expect(r.match?.brandName).toBe('Napa')
    expect(r.close).toBe(true)
  })

  test('very short names get no letter slack', () => {
    expect(allowedEdits(3)).toBe(0)
    expect(allowedEdits(5)).toBe(1)
    expect(allowedEdits(9)).toBe(2)
  })

  test('the medicine search box finds a brand typed with a typo', async () => {
    expect((await searchDrugs('seklo')).map((d) => d.brandName)).toContain('Seclo')
    expect((await searchDrugs('osartill')).map((d) => d.brandName)).toContain('Osartil')
  })

  test('search results carry price and pack info when the source has them', async () => {
    const [napa] = await searchDrugs('napa', 1)
    expect(napa).toHaveProperty('unitPrice')
    expect(napa).toHaveProperty('packageInfo')
  })
})

describe('chat medicine lookup', () => {
  test('the leaflet keeps only the sections the chat may quote, trimmed, dosage falling back to Dosage', () => {
    const long = `${'Take with water. '.repeat(60)}End.`
    const l = leafletOf('Proton pump inhibitors', [
      { title: 'Indications', body: 'Ulcers.' },
      { title: 'Pharmacology', body: 'Not quoted.' },
      { title: 'Dosage', body: long },
      { title: 'Side Effects', body: 'Headache.' },
    ])
    expect(l).toMatchObject({
      therapeuticClass: 'Proton pump inhibitors',
      indications: 'Ulcers.',
      sideEffects: 'Headache.',
      contraindications: null,
      precautions: null,
    })
    expect(l.dosage?.length).toBeLessThanOrEqual(602)
    expect(l.dosage?.endsWith('…')).toBe(true)
    expect(JSON.stringify(l)).not.toContain('Not quoted')
  })

  test('the lookup always carries the not-advice note', async () => {
    const r = await drugLookup('seclo')
    expect(r.drugs[0]?.brandName).toBe('Seclo')
    expect(r.note).toMatch(/doctor or pharmacist/)
  })
})
