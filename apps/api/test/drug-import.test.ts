import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { importDgdaDrugs } from '@jotno/db/import-drugs'
import { importDrugx, RelinkTooLow, sampleCsv } from '@jotno/db/import-drugx'
import { members } from '@jotno/db/schema/identity'
import { prescriptionItems } from '@jotno/db/schema/records'
import { drugGenerics, drugs } from '@jotno/db/schema/reference'
import { and, eq, sql } from 'drizzle-orm'
import { db } from '../src/db'
import { searchDrugs } from '../src/services/drugs'
import { type FamilyBasic, resetAll, seed } from './helpers'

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

const DRUGX = readFileSync(new URL('./fixtures/drugx-sample.csv', import.meta.url), 'utf8')
const brand = (name: string, strength: string) =>
  and(sql`lower(${drugs.brandName}) = ${name.toLowerCase()}`, eq(drugs.strength, strength))

describe('DrugX import', () => {
  test('re-points prescription items and allergies to DrugX rows, deletes the old rows, and a re-run changes nothing', async () => {
    await resetAll()
    const fam = await seed<FamilyBasic>('family_with_records')
    await db()
      .transaction(async (tx) => {
        const [napa] = await tx.select().from(drugs).where(brand('Napa', '500 mg'))
        const [seclo] = await tx.select().from(drugs).where(brand('Seclo', '20 mg'))
        if (!napa || !seclo) throw new Error('sample rows missing')
        await tx.update(prescriptionItems).set({ drugId: null })
        const [item] = await tx.select({ id: prescriptionItems.id }).from(prescriptionItems).limit(1)
        if (!item) throw new Error('no prescription items in the seed')
        await tx.update(prescriptionItems).set({ drugId: napa.id }).where(eq(prescriptionItems.id, item.id))
        const memberId = fam.members.ammu.memberId
        await tx
          .update(members)
          .set({ allergies: [{ name: 'Seclo', drugId: seclo.id, severity: 'moderate' }] })
          .where(eq(members.id, memberId))

        const first = await importDrugx(tx, [DRUGX], sampleCsv())
        expect(first).toMatchObject({
          brands: 9,
          generics: 7,
          skipped: 1,
          upsertedBrands: 9,
          upsertedGenerics: 7,
          relinkedItems: 1,
          relinkedAllergies: 1,
          unlinkedItems: 0,
          unlinkedAllergies: 0,
        })
        expect(first.deleted).toBeGreaterThan(20)

        const sources = await tx.selectDistinct({ s: drugs.source }).from(drugs)
        // the old register and sample are gone; DrugX and medicines families saved stay
        expect(sources.map((x) => x.s).sort()).toEqual(expect.arrayContaining(['drugx']))
        expect(sources.map((x) => x.s)).not.toContain('sample-unverified')
        expect(sources.map((x) => x.s)).not.toContain('dgda')
        const [linked] = await tx
          .select({ externalId: drugs.externalId, price: drugs.unitPrice, generic: drugGenerics.therapeuticClass })
          .from(prescriptionItems)
          .innerJoin(drugs, eq(drugs.id, prescriptionItems.drugId))
          .leftJoin(drugGenerics, eq(drugGenerics.id, drugs.genericRef))
          .where(eq(prescriptionItems.id, item.id))
        expect(linked).toEqual({ externalId: '90001', price: 1.2, generic: 'Non opioid analgesics' })
        const [m] = await tx.select({ allergies: members.allergies }).from(members).where(eq(members.id, memberId))
        const [newSeclo] = await tx.select().from(drugs).where(brand('Seclo', '20 mg'))
        expect(m?.allergies[0]?.drugId).toBe(newSeclo?.id)
        expect(newSeclo?.aliases).toContain('সেকলো')

        const again = await importDrugx(tx, [DRUGX], sampleCsv())
        expect(again).toMatchObject({
          upsertedBrands: 0,
          upsertedGenerics: 0,
          relinkedItems: 0,
          relinkedAllergies: 0,
          unlinkedItems: 0,
          deleted: 0,
        })
        throw new Rollback()
      })
      .catch((e) => {
        if (!(e instanceof Rollback)) throw e
      })
  })

  test('refuses and changes nothing when more than 5% of linked items would lose their medicine', async () => {
    await db()
      .transaction(async (tx) => {
        // Sergel is in the old sample but not in DrugX: every linked item would be left unlinked
        const [old] = await tx.select().from(drugs).where(sql`lower(${drugs.brandName}) = 'sergel'`)
        if (!old) throw new Error('sample row missing')
        await tx.update(prescriptionItems).set({ drugId: old.id })
        const before = await tx.select({ n: sql<number>`count(*)::int` }).from(drugs)
        const err = await importDrugx(tx, [DRUGX], sampleCsv()).catch((e: unknown) => e)
        expect(err).toBeInstanceOf(RelinkTooLow)
        expect((err as RelinkTooLow).unmatched).toEqual(['Sergel'])
        const after = await tx.select({ n: sql<number>`count(*)::int` }).from(drugs)
        expect(after[0]?.n).toBe(before[0]?.n)
        expect(await tx.select().from(drugs).where(eq(drugs.source, 'drugx'))).toHaveLength(0)
        throw new Rollback()
      })
      .catch((e) => {
        if (!(e instanceof Rollback)) throw e
      })
  })
})
