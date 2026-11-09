import { members } from '@jotno/db/schema/identity'
import { facilities, labResults, records } from '@jotno/db/schema/records'
import { labTests } from '@jotno/db/schema/reference'
import type { LabSeriesDto } from '@jotno/shared/types/chat'
import type { MemberTestDto } from '@jotno/shared/types/health'
import { and, asc, desc, eq, gte, lte, or, type SQL, sql } from 'drizzle-orm'
import type { Actor } from '../authz/actor'
import { visibleRecordsWhere } from '../authz/records'
import { db } from '../db'
import { notFound } from '../http/errors'

const num = (v: string | null) => (v === null ? null : Number(v))

/** 404 unless the member is in the actor's family. */
export async function familyMember(actor: Actor, memberId: string) {
  const [m] = await db()
    .select()
    .from(members)
    .where(and(eq(members.id, memberId), eq(members.familyId, actor.familyId)))
  if (!m) throw notFound()
  return m
}

/**
 * Test key used in URLs: the canonical code ("hba1c"), or "raw:<name>" for names that didn't map to a
 * catalogue test (they still get a list entry and a chart, 01 §7.2).
 */
export const testKeyOf = (code: string | null, rawName: string) => code ?? `raw:${rawName.trim().toLowerCase()}`

async function resolveTest(key: string) {
  const k = key.trim()
  if (k.startsWith('raw:')) return { known: null, raw: k.slice(4).toLowerCase() }
  const low = k.toLowerCase()
  const [known] = await db()
    .select()
    .from(labTests)
    .where(or(eq(labTests.code, low), sql`lower(${labTests.nameEn}) = ${low}`, eq(labTests.nameBn, k)))
  return { known: known ?? null, raw: low }
}

/**
 * One test over time for a member, in the canonical unit when every point converts (05 §5).
 * The band comes from the most recent report's printed range, scaled like the values.
 */
export async function labSeries(
  actor: Actor,
  memberId: string,
  testKey: string,
  from?: string,
  to?: string,
): Promise<LabSeriesDto & { points: (LabSeriesDto['points'][number] & { facility: string | null })[] }> {
  await familyMember(actor, memberId)
  const { known, raw } = await resolveTest(testKey)
  const conds: SQL[] = [
    visibleRecordsWhere(actor),
    eq(records.memberId, memberId),
    known ? eq(labResults.testId, known.id) : (sql`lower(${labResults.rawName}) = ${raw}` as SQL),
  ]
  if (from) conds.push(gte(labResults.measuredOn, from))
  if (to) conds.push(lte(labResults.measuredOn, to))
  const rows = await db()
    .select({ l: labResults, facility: facilities.name })
    .from(labResults)
    .innerJoin(records, eq(records.id, labResults.recordId))
    .leftJoin(facilities, eq(facilities.id, records.facilityId))
    .where(and(...conds))
    .orderBy(asc(labResults.measuredOn))
  const last = rows[rows.length - 1]?.l
  const factor =
    last && last.valueCanonical !== null && last.valueNum !== null && Number(last.valueNum) !== 0
      ? Number(last.valueCanonical) / Number(last.valueNum)
      : 1
  const scaled = (v: string | null) => (v === null ? null : Math.round(Number(v) * factor * 100) / 100)
  return {
    test: {
      code: known?.code ?? null,
      name: known?.nameEn ?? rows[0]?.l.rawName ?? testKey,
      nameBn: known?.nameBn ?? null,
      unit: known?.canonicalUnit || null,
    },
    refLow: last ? scaled(last.refLow) : null,
    refHigh: last ? scaled(last.refHigh) : null,
    points: rows.map(({ l, facility }) => ({
      date: l.measuredOn,
      value: l.valueCanonical !== null ? Number(l.valueCanonical) : num(l.valueNum),
      valueText: l.valueText ?? l.valueNum ?? '',
      unit: l.valueCanonical !== null ? l.unitCanonical : l.unitRaw,
      unitRaw: l.unitRaw,
      flag: l.flag,
      recordId: l.recordId,
      facility,
    })),
  }
}

/** Tests tab (01 §7.2): every test ever recorded, latest value + flag + a sparkline (last 8 values). */
export async function memberTests(actor: Actor, memberId: string): Promise<MemberTestDto[]> {
  await familyMember(actor, memberId)
  const rows = await db()
    .select({ l: labResults, code: labTests.code, nameEn: labTests.nameEn, nameBn: labTests.nameBn })
    .from(labResults)
    .innerJoin(records, eq(records.id, labResults.recordId))
    .leftJoin(labTests, eq(labTests.id, labResults.testId))
    .where(and(visibleRecordsWhere(actor), eq(records.memberId, memberId), sql`${labResults.imagingFindings} is null`))
    .orderBy(desc(labResults.measuredOn))
  const groups = new Map<string, typeof rows>()
  for (const r of rows) {
    const key = testKeyOf(r.code, r.l.rawName)
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  return [...groups.entries()].map(([key, g]) => {
    const latest = g[0]?.l
    const first = g[0]
    return {
      key,
      name: first?.nameEn ?? latest?.rawName ?? key,
      nameBn: first?.nameBn ?? null,
      latest: latest
        ? {
            date: latest.measuredOn,
            valueText: latest.valueText ?? latest.valueNum ?? '',
            unit: latest.unitRaw,
            flag: latest.flag,
            recordId: latest.recordId,
          }
        : null,
      count: g.length,
      spark: g
        .slice(0, 8)
        .reverse()
        .map((r) => (r.l.valueCanonical !== null ? Number(r.l.valueCanonical) : num(r.l.valueNum)))
        .filter((v): v is number => v !== null),
    }
  })
}
