import { beforeEach, describe, expect, test } from 'bun:test'
import { prescriptionItems } from '@jotno/db/schema/records'
import { drugs } from '@jotno/db/schema/reference'
import { eq } from 'drizzle-orm'
import { db } from '../src/db'
import { matchDrug } from '../src/services/drug-match'
import { type Client, type FamilyBasic, loginAs, resetAll, seed } from './helpers'

let fam: FamilyBasic
let owner: Client

beforeEach(async () => {
  await resetAll()
  await db().delete(drugs).where(eq(drugs.source, 'user'))
  fam = await seed<FamilyBasic>('family_basic')
  owner = await loginAs('01711000001')
})

const save = (medicines: Record<string, unknown>[]) =>
  owner.post<{ id: string }>('/api/v1/records/manual', {
    memberId: fam.members.abbu.memberId,
    type: 'prescription',
    recordDate: '2026-11-01',
    details: { medicines },
  })

describe('medicines that are in no list', () => {
  test('are added when the record is saved, once, and then match the next prescription', async () => {
    const r = await save([
      { rawText: 'Tab. CARDI-B 50 mg', brand: 'CARDI-B', strength: '50 mg', form: 'tablet', isContinuing: true },
    ])
    expect(r.status).toBe(201)
    const added = await db().select().from(drugs).where(eq(drugs.source, 'user'))
    expect(added).toHaveLength(1)
    expect(added[0]).toMatchObject({ brandName: 'Cardi-B', strength: '50 mg', form: 'tablet', verified: false })
    const [item] = await db().select().from(prescriptionItems).where(eq(prescriptionItems.recordId, r.body.id))
    expect(item?.drugId).toBe(added[0]?.id)

    // the same medicine again reuses the row
    await save([
      { rawText: 'Tab. Cardi-B 50mg', brand: 'Cardi-B', strength: '50 mg', form: 'tablet', isContinuing: false },
    ])
    expect(await db().select().from(drugs).where(eq(drugs.source, 'user'))).toHaveLength(1)

    const next = await matchDrug({ rawText: 'CARDI-B 50', brand: 'CARDI-B 50', genericGuess: null, strength: null })
    expect(next.match?.id).toBe(added[0]?.id)
  })

  test('a line without a usable name adds nothing', async () => {
    await save([{ rawText: '1+0+1', isContinuing: false }])
    expect(await db().select().from(drugs).where(eq(drugs.source, 'user'))).toHaveLength(0)
  })
})
