import { describe, expect, it } from 'vitest'
import { labTestLabel } from './record-display'

describe('labTestLabel', () => {
  const fbs = { en: 'Fasting blood glucose', bn: 'খালি পেটে রক্তের গ্লুকোজ' }
  const a1c = { en: 'HbA1c', bn: 'এইচবিএওয়ানসি' }
  it('uses the Bangla name in the Bangla UI', () => expect(labTestLabel(fbs, 'FBS', 'bn')).toBe(fbs.bn))
  it('keeps printed abbreviations in English', () => {
    expect(labTestLabel(a1c, 'HbA1c', 'bn')).toBe('HbA1c')
    expect(labTestLabel({ en: 'eGFR', bn: 'ইজিএফআর' }, 'eGFR', 'bn')).toBe('eGFR')
  })
  it('falls back to the raw name when unmatched', () => expect(labTestLabel(null, 'Xyz panel', 'bn')).toBe('Xyz panel'))
  it('uses the English name in the English UI', () => expect(labTestLabel(fbs, 'FBS', 'en')).toBe(fbs.en))
})

describe('shortMaker', () => {
  it('keeps the company name only', async () => {
    const { shortMaker } = await import('~/components/ui/DrugAutocomplete')
    expect(shortMaker('Beximco Pharmaceuticals Ltd., Kaliakoir')).toBe('Beximco')
    expect(shortMaker('Square Pharmaceuticals PLC, Pabna')).toBe('Square')
    expect(shortMaker('Renata PLC')).toBe('Renata')
    expect(shortMaker('Incepta Pharmaceuticals Ltd.')).toBe('Incepta')
    expect(shortMaker(null)).toBeNull()
  })
})
