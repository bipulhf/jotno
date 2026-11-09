import { describe, expect, test } from 'bun:test'
import { cleanTradeName, dgdaToDrug, parseDgdaExport, splitGenericStrength } from './dgda'

describe('DGDA medicine export', () => {
  test.each([
    ['Paracetamol 500 mg', 'Paracetamol', '500 mg'],
    [
      'Paracetamol + Tramadol Hydrochloride 325 mg + 37.5 mg',
      'Paracetamol + Tramadol Hydrochloride',
      '325 mg + 37.5 mg',
    ],
    ['Calcium + Vitamin D3 500 mg + 200 IU', 'Calcium + Vitamin D3', '500 mg + 200 IU'],
    ['Gemcitabine 1 gm/vial', 'Gemcitabine', '1 gm/vial'],
    ['Clonazepam .5 mg', 'Clonazepam', '.5 mg'],
    ['Timolol Maleate .25 %', 'Timolol Maleate', '.25 %'],
    ['Omega 3 Fatty Acid 1000 mg', 'Omega 3 Fatty Acid', '1000 mg'],
    ['Poly Ethylene Glycol 3350 17 gm', 'Poly Ethylene Glycol 3350', '17 gm'],
    ['Oral Rehydration Salts', 'Oral Rehydration Salts', null],
  ])('split %s', (text, generic, strength) => {
    expect(splitGenericStrength(text)).toEqual({ generic, strength })
  })

  test.each([
    ['F-2 Tablet 40 mg', 'F-2'],
    ['gemcit 1000', 'Gemcit 1000'],
    ['Esmax 20', 'Esmax 20'],
    ['LOSECTIL V 40', 'Losectil V 40'],
    ['Napa Extend', 'Napa Extend'],
    ['Seclo 20 Capsule', 'Seclo 20'],
  ])('trade name %s', (raw, clean) => expect(cleanTradeName(raw)).toBe(clean))

  test('raw materials, veterinary products and devices are skipped', () => {
    const base = { company: 'X Ltd.', trade: 'Y', genericWithStrength: 'Paracetamol 2 gm', form: 'Tablet', dar: '1' }
    expect(dgdaToDrug({ ...base, form: 'Kg' })).toBeNull()
    expect(dgdaToDrug({ ...base, form: 'Bolus' })).toBeNull()
    expect(dgdaToDrug({ ...base, trade: 'Adpara Bolus Vet' })).toBeNull()
    expect(dgdaToDrug({ ...base, trade: 'Acetone BP (API)' })).toBeNull()
    expect(dgdaToDrug({ ...base, form: 'Condom' })).toBeNull()
    expect(dgdaToDrug(base)).toMatchObject({
      brandName: 'Y',
      genericName: 'Paracetamol',
      strength: '2 gm',
      form: 'tablet',
      manufacturer: 'X Ltd.',
      verified: true,
      source: 'dgda',
      registrationNo: '1',
    })
  })

  test('parses the export, drops duplicates by DAR number, rejects other files', () => {
    const csv = [
      'SL,Company,"Trade Name","Generic Name With Strength","Dosage Form","DAR No"',
      '1,"Beximco Pharmaceuticals PLC.",Napa,"Caffeine + Paracetamol 65 mg + 500 mg",Tablet,032-0004-006',
      '2,"Beximco Pharmaceuticals PLC.",Napa,"Caffeine + Paracetamol 65 mg + 500 mg",Tablet,032-0004-006',
      '3,"AB Life Science","Acetone BP (API)","Acetone 1000 ml",Liter,481-0004-034',
    ].join('\n')
    const { rows, skipped } = parseDgdaExport(csv)
    expect(rows).toHaveLength(1)
    expect(skipped).toBe(2)
    expect(rows[0]?.registrationNo).toBe('032-0004-006')
    expect(() => parseDgdaExport('a,b\n1,2')).toThrow()
  })
})
