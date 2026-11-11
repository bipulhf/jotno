import { members } from '@jotno/db/schema/identity'
import {
  billItems,
  bills,
  doctors,
  episodes,
  facilities,
  followUps,
  labResults,
  prescriptionItems,
  recordFiles,
  records,
  vaccinations,
} from '@jotno/db/schema/records'
import { labTests } from '@jotno/db/schema/reference'
import type { RecordDetailDto, RecordSummaryDto } from '@jotno/shared/types/records'
import { and, asc, desc, eq, inArray, type SQL, sql } from 'drizzle-orm'
import type { Actor } from '../authz/actor'
import { canManageRecordsOf, canSetPrivate, visibleRecord, visibleRecordsWhere } from '../authz/records'
import { db } from '../db'

const n = (v: string | null) => (v === null ? null : Number(v))

const summarySelect = {
  r: records,
  episodeTitle: episodes.title,
  doctorName: doctors.name,
  facilityName: facilities.name,
  pageCount: sql<number>`(select count(*)::int from record_files rf where rf.record_id = "records"."id")`,
  thumbFileId: sql<
    string | null
  >`(select rf.id from record_files rf where rf.record_id = "records"."id" and rf.thumb_key is not null order by rf.page_index limit 1)`,
  isImaging: sql<boolean>`exists(select 1 from lab_results lr where lr.record_id = "records"."id" and lr.imaging_findings is not null)`,
}

type SummaryRow = {
  r: typeof records.$inferSelect
  episodeTitle: string | null
  doctorName: string | null
  facilityName: string | null
  pageCount: number
  thumbFileId: string | null
  isImaging: boolean
}

export function toSummary(row: SummaryRow): RecordSummaryDto {
  const r = row.r
  return {
    id: r.id,
    memberId: r.memberId,
    type: r.type,
    status: r.status,
    visibility: r.visibility,
    title: r.title,
    recordDate: r.recordDate,
    episode: r.episodeId && row.episodeTitle ? { id: r.episodeId, title: row.episodeTitle } : null,
    doctorName: row.doctorName,
    facilityName: row.facilityName,
    pageCount: row.pageCount,
    thumbFileId: row.thumbFileId,
    isImaging: row.isImaging,
    createdAt: r.createdAt.toISOString(),
  }
}

export function summaryQuery(where: SQL) {
  return db()
    .select(summarySelect)
    .from(records)
    .leftJoin(episodes, eq(episodes.id, records.episodeId))
    .leftJoin(doctors, eq(doctors.id, records.doctorId))
    .leftJoin(facilities, eq(facilities.id, records.facilityId))
    .where(where)
}

type ListOpts = {
  member?: string | undefined
  types: string[]
  episode?: string | undefined
  doctor?: string | undefined
  facility?: string | undefined
  cursor?: string | undefined
  limit: number
}

const encodeCursor = (r: typeof records.$inferSelect) =>
  Buffer.from(JSON.stringify([r.recordDate ?? '0001-01-01', r.createdAt.toISOString(), r.id])).toString('base64url')

export async function listRecords(
  actor: Actor,
  q: ListOpts,
): Promise<{ items: RecordSummaryDto[]; nextCursor: string | null }> {
  const conds: SQL[] = [visibleRecordsWhere(actor)]
  if (q.member) conds.push(eq(records.memberId, q.member))
  if (q.types.length) conds.push(inArray(records.type, q.types as (typeof records.$inferSelect)['type'][]))
  if (q.episode) conds.push(eq(records.episodeId, q.episode))
  if (q.doctor) conds.push(eq(records.doctorId, q.doctor))
  if (q.facility) conds.push(eq(records.facilityId, q.facility))
  if (q.cursor) {
    try {
      const [d, c, id] = JSON.parse(Buffer.from(q.cursor, 'base64url').toString()) as [string, string, string]
      conds.push(
        sql`(coalesce(${records.recordDate}, '0001-01-01'::date), ${records.createdAt}, ${records.id}) < (${d}::date, ${c}::timestamptz, ${id}::uuid)`,
      )
    } catch {
      /* bad cursor → first page */
    }
  }
  const rows = await summaryQuery(and(...conds) as SQL)
    .orderBy(desc(sql`coalesce(${records.recordDate}, '0001-01-01'::date)`), desc(records.createdAt), desc(records.id))
    .limit(q.limit + 1)
  const page = rows.slice(0, q.limit)
  const last = page[page.length - 1]
  return { items: page.map(toSummary), nextCursor: rows.length > q.limit && last ? encodeCursor(last.r) : null }
}

export async function getRecordDetail(
  actor: Actor,
  id: string,
  opts: { includeDrafts?: boolean } = {},
): Promise<RecordDetailDto> {
  const rec = await visibleRecord(actor, id, opts)
  const [row] = await summaryQuery(eq(records.id, id))
  if (!row) throw new Error('record vanished')
  const [member] = await db()
    .select({ id: members.id, familyId: members.familyId, userId: members.userId, role: members.role })
    .from(members)
    .where(eq(members.id, rec.memberId))
  const [files, meds, tests, billRows, items, vacc, follow, doc, fac] = await Promise.all([
    db().select().from(recordFiles).where(eq(recordFiles.recordId, id)).orderBy(asc(recordFiles.pageIndex)),
    db()
      .select()
      .from(prescriptionItems)
      .where(eq(prescriptionItems.recordId, id))
      .orderBy(asc(prescriptionItems.position)),
    db()
      .select({ l: labResults, code: labTests.code, nameEn: labTests.nameEn, nameBn: labTests.nameBn })
      .from(labResults)
      .leftJoin(labTests, eq(labTests.id, labResults.testId))
      .where(eq(labResults.recordId, id))
      .orderBy(asc(labResults.position)),
    db().select().from(bills).where(eq(bills.recordId, id)),
    db().select().from(billItems).where(eq(billItems.recordId, id)).orderBy(asc(billItems.position)),
    db().select().from(vaccinations).where(eq(vaccinations.recordId, id)),
    db().select().from(followUps).where(eq(followUps.recordId, id)),
    rec.doctorId ? db().select().from(doctors).where(eq(doctors.id, rec.doctorId)) : Promise.resolve([]),
    rec.facilityId ? db().select().from(facilities).where(eq(facilities.id, rec.facilityId)) : Promise.resolve([]),
  ])
  const details = (rec.details ?? {}) as {
    complaints?: string[]
    diagnoses?: string[]
    advisedTests?: string[]
    followUpText?: string | null
    summary?: string | null
  }
  const bill = billRows[0]
  const v = vacc[0]
  const f = follow[0]
  return {
    ...toSummary(row),
    notes: rec.notes,
    reason: rec.reason,
    canEdit: member ? canManageRecordsOf(actor, member) : false,
    canSetPrivate: canSetPrivate(actor, rec),
    files: files.map((x) => ({
      id: x.id,
      pageIndex: x.pageIndex,
      mime: x.mime,
      width: x.width,
      height: x.height,
      ready: x.previewKey !== null,
    })),
    doctor: doc[0] ? { id: doc[0].id, name: doc[0].name, specialty: doc[0].specialty } : null,
    facility: fac[0] ? { id: fac[0].id, name: fac[0].name } : null,
    details: {
      complaints: details.complaints ?? [],
      diagnoses: details.diagnoses ?? [],
      advisedTests: details.advisedTests ?? [],
      followUp:
        f || details.followUpText
          ? { text: f?.note ?? details.followUpText ?? null, dueDate: f?.dueDate ?? null }
          : null,
      summary: details.summary ?? null,
    },
    medicines: meds.map((m) => ({
      id: m.id,
      rawText: m.rawText,
      brand: m.brand,
      generic: m.generic,
      strength: m.strength,
      form: m.form,
      dosePattern: m.dosePattern,
      timing: m.timing,
      durationDays: m.durationDays,
      isContinuing: m.isContinuing,
      instructions: m.instructions,
      startDate: m.startDate,
      endDate: m.endDate,
      stoppedOn: m.stoppedOn,
    })),
    tests: tests.map(({ l, code, nameEn, nameBn }) => ({
      id: l.id,
      rawName: l.rawName,
      testCode: code,
      testName: nameEn && nameBn ? { en: nameEn, bn: nameBn } : null,
      panel: l.panel,
      valueNum: n(l.valueNum),
      valueText: l.valueText,
      unitRaw: l.unitRaw,
      valueCanonical: n(l.valueCanonical),
      unitCanonical: l.unitCanonical,
      refLow: n(l.refLow),
      refHigh: n(l.refHigh),
      refText: l.refText,
      flag: l.flag,
      imagingFindings: l.imagingFindings,
    })),
    bill: bill
      ? {
          vendor: bill.vendor,
          total: Number(bill.totalAmount),
          category: bill.category,
          claimStatus: bill.claimStatus,
          reimbursedAmount: n(bill.reimbursedAmount),
          items: items.map((i) => ({
            id: i.id,
            description: i.description,
            category: i.category,
            amount: Number(i.amount),
          })),
        }
      : null,
    vaccination: v
      ? {
          vaccineName: v.vaccineName,
          doseNumber: v.doseNumber,
          givenOn: v.givenOn,
          place: v.place,
          nextDueOn: v.nextDueOn,
        }
      : null,
    extractionMeta: rec.extractionMeta,
  }
}
