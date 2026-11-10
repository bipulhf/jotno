import { describe, expect, test } from 'bun:test'
import { CsvStream, parseCsv } from './csv'
import { cleanText, readDrugx } from './drugx'

const HEADER = [
  'brand_id',
  'brand_name',
  'dosage_form',
  'strength',
  'generic_id',
  'generic_name',
  'manufacturer',
  'unit_price_bdt',
  'package_info',
  'package_info2',
  'medicine_for',
  'current_production',
  'generic_innovators_monograph_url',
  'manufacturer_description',
  'Indications',
  'Side Effects',
  'Therapeutic Class',
  '0',
]

const line = (cells: string[]) => cells.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')

const FILE = `﻿${[
  line(HEADER),
  line([
    '1',
    '  Napa  Extra',
    'Tablet',
    '500 mg+65 mg',
    '10',
    'Paracetamol + Caffeine',
    'Beximco Pharmaceuticals Ltd',
    '2.50',
    'Unit Price: ৳ 2.50 (200s pack: ৳ 500.00)',
    '',
    '1',
    '1',
    'https://example.com/napa.pdf',
    'A maker, with a comma',
    'Fever and pain:\n- headache\n- toothache',
    'Rarely, skin rash.',
    'Non opioid analgesics',
    'noise',
  ]),
  line([
    '2',
    'Bovicare',
    'Bolus',
    '1 gm',
    '11',
    'Albendazole',
    'Vet Ltd',
    '5',
    '',
    '',
    '2',
    '1',
    '',
    '',
    '',
    '',
    '',
    '',
  ]),
  line([
    '3',
    'Napa',
    'Syrup',
    '120 mg/5 ml',
    '12',
    'Paracetamol',
    'Beximco',
    '',
    '',
    '',
    '1',
    '0',
    '',
    '',
    '',
    '',
    '',
    '',
  ]),
].join('\r\n')}\r\n`

describe('DrugX parser', () => {
  test('streams rows whose quoted cells span lines and pieces, the same as the whole-text parser', () => {
    const whole = parseCsv(FILE.slice(1))
    for (const size of [1, 2, 7, 64]) {
      const csv = new CsvStream()
      const rows: string[][] = []
      for (let i = 0; i < FILE.length; i += size) rows.push(...csv.push(FILE.slice(i, i + size)))
      rows.push(...csv.end())
      expect(rows, `pieces of ${size}`).toEqual(whole)
    }
  })

  test('drops the BOM, cleans names, skips veterinary products and maps the monograph sections', async () => {
    const { brands, generics, skipped } = await readDrugx([FILE])
    expect(skipped).toBe(1)
    expect(brands.map((b) => b.externalId)).toEqual(['1', '3'])
    expect(brands[0]).toEqual({
      externalId: '1',
      genericExternalId: '10',
      brandName: 'Napa Extra',
      genericName: 'Paracetamol + Caffeine',
      strength: '500 mg+65 mg',
      form: 'tablet',
      manufacturer: 'Beximco Pharmaceuticals Ltd',
      unitPrice: 2.5,
      packageInfo: 'Unit Price: ৳ 2.50 (200s pack: ৳ 500.00)',
      inProduction: true,
    })
    expect(brands[1]).toMatchObject({ unitPrice: null, packageInfo: null, inProduction: false, form: 'syrup' })
    const g = generics.find((x) => x.externalId === '10')
    expect(g?.therapeuticClass).toBe('Non opioid analgesics')
    expect(g?.monographUrl).toBe('https://example.com/napa.pdf')
    // source order, multi-line text kept, the maker's description and noise columns left out
    expect(g?.sections).toEqual([
      { title: 'Indications', body: 'Fever and pain:\n- headache\n- toothache' },
      { title: 'Side Effects', body: 'Rarely, skin rash.' },
    ])
    expect(generics.find((x) => x.externalId === '12')?.sections).toEqual([])
  })

  test('a file that is not a DrugX export is refused', async () => {
    await expect(readDrugx(['brand_name,generic_name\nNapa,Paracetamol\n'])).rejects.toThrow(/Not a DrugX export/)
  })

  test('non-breaking and repeated spaces are tidied', () => {
    expect(cleanText('  Seclo  20 ')).toBe('Seclo 20')
  })
})
