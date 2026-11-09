import { describe, expect, test } from 'bun:test'
import { importDgdaDrugs } from '@jotno/db/import-drugs'
import { drugs } from '@jotno/db/schema/reference'
import { eq } from 'drizzle-orm'
import { db } from '../src/db'
import { searchDrugs } from '../src/services/drugs'

const HEAD = 'SL,Company,"Trade Name","Generic Name With Strength","Dosage Form","DAR No"'
const SAMPLE =
  'brand_name,generic_name,strength,form,manufacturer,aliases,verified,source\nZzapa,Paracetamol,500 mg,tablet,,জ্যাপা,false,sample-unverified\n'
class Rollback extends Error {}

describe('DGDA drug import', () => {
  test('upserts by DAR number (re-run updates, no duplicates), carries Bangla aliases, skips raw materials', async () => {
    const v1 = [
      HEAD,
      '1,"Test Pharma Ltd.",Zzapa,"Paracetamol 500 mg",Tablet,999-0001-001',
      '2,"Test Pharma Ltd.","Acetone BP (API)","Acetone 1000 ml",Liter,999-0002-001',
    ].join('\n')
    const v2 = v1.replace('Paracetamol 500 mg', 'Paracetamol 650 mg')
    await db()
      .transaction(async (tx) => {
        const r1 = await importDgdaDrugs(tx, v1, SAMPLE)
        expect(r1).toMatchObject({ upserted: 1, skipped: 1 })
        await importDgdaDrugs(tx, v2, SAMPLE)
        const rows = await tx.select().from(drugs).where(eq(drugs.registrationNo, '999-0001-001'))
        expect(rows).toHaveLength(1)
        expect(rows[0]).toMatchObject({ brandName: 'Zzapa', strength: '650 mg', verified: true, source: 'dgda' })
        expect(rows[0]?.aliases).toEqual(['জ্যাপা'])
        throw new Rollback()
      })
      .catch((e) => {
        if (!(e instanceof Rollback)) throw e
      })
  })

  test('autocomplete returns each product once and includes the maker', async () => {
    const res = await searchDrugs('napa')
    expect(res[0]?.brandName).toBe('Napa')
    const keys = res.map((d) => `${d.brandName}|${d.strength}|${d.form}`)
    expect(new Set(keys).size).toBe(keys.length)
    expect(res[0]).toHaveProperty('manufacturer')
  })
})
