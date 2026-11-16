import { members } from '@jotno/db/schema/identity'
import {
  billItems,
  bills,
  doctors,
  episodes,
  facilities,
  labResults,
  prescriptionItems,
  records,
} from '@jotno/db/schema/records'
import { labTests } from '@jotno/db/schema/reference'
import { clock } from '@jotno/shared/clock'
import { toLocalDate } from '@jotno/shared/dates'
import { RECORD_TYPES } from '@jotno/shared/schemas/records'
import type { ChatActionDto } from '@jotno/shared/types/chat'
import { and, asc, count, desc, eq, gte, ilike, inArray, isNull, lte, or, type SQL, sql } from 'drizzle-orm'
import { z } from 'zod'
import type { Actor } from '../authz/actor'
import { visibleRecordsWhere } from '../authz/records'
import { db } from '../db'
import { notFound } from '../http/errors'
import { ACTION_TOOLS, isActionTool, proposeAction } from './chat-actions'
import { fitResult } from './chat-result-fit'
import { drugLookup } from './drugs'
import { labSeries as seriesFor } from './labs'
import { getRecordDetail } from './record-queries'
import { searchForChat } from './search'

/** Per-turn state: ids the model may cite, charts it asked for, labels for citation chips, prepared actions. */
export type ToolContext = {
  actor: Actor
  returned: Map<string, { recordType: string; recordDate: string | null; title: string; memberName: string }>
  charts: { chartId: string; memberId: string; test: string }[]
  /** Thread the question belongs to (prepared actions are kept against it). */
  threadId?: string
  actions?: ChatActionDto[]
}

const uuid = z.string().uuid()
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const MAX_TEXT = 2000
const cut = (s: string | null | undefined) => (s && s.length > MAX_TEXT ? `${s.slice(0, MAX_TEXT)}…` : (s ?? null))
const num = (v: string | null) => (v === null ? null : Number(v))

async function familyMembers(actor: Actor) {
  return db()
    .select({
      id: members.id,
      name: members.displayName,
      relation: members.relation,
      dob: members.dob,
      birthYear: members.approxBirthYear,
      sex: members.sex,
      bloodGroup: members.bloodGroup,
      allergies: members.allergies,
      conditions: members.conditions,
      heightCm: members.heightCm,
      weightKg: members.weightKg,
    })
    .from(members)
    .where(eq(members.familyId, actor.familyId))
    .orderBy(asc(members.createdAt))
}

function age(dob: string | null, birthYear: number | null): number | null {
  const y = Number(toLocalDate(clock.now()).slice(0, 4))
  if (dob) return y - Number(dob.slice(0, 4))
  return birthYear ? y - birthYear : null
}

async function memberIn(actor: Actor, memberId: string) {
  const all = await familyMembers(actor)
  const m = all.find((x) => x.id === memberId)
  if (!m) throw notFound('member not found in this family')
  return { m, all }
}

/** Remember records the model saw so it may cite them. */
/** One record as the model sees it (no files, long text trimmed), remembered so it can be cited. */
export async function recordForModel(ctx: ToolContext, recordId: string) {
  const d = await getRecordDetail(ctx.actor, recordId)
  await remember(ctx, [d.id])
  const { files: _files, canEdit: _e, canSetPrivate: _p, thumbFileId: _t, ...rest } = d
  return { ...rest, notes: cut(rest.notes), details: { ...rest.details, summary: cut(rest.details.summary) } }
}

export async function remember(ctx: ToolContext, ids: string[]): Promise<void> {
  const fresh = [...new Set(ids)].filter((id) => !ctx.returned.has(id))
  if (!fresh.length) return
  const rows = await db()
    .select({
      id: records.id,
      type: records.type,
      recordDate: records.recordDate,
      title: records.title,
      memberName: members.displayName,
    })
    .from(records)
    .innerJoin(members, eq(members.id, records.memberId))
    .where(and(visibleRecordsWhere(ctx.actor), inArray(records.id, fresh)))
  for (const r of rows)
    ctx.returned.set(r.id, {
      recordType: r.type,
      recordDate: r.recordDate,
      title: r.title ?? '',
      memberName: r.memberName,
    })
}

function dateRange(col: Parameters<typeof gte>[0], from?: string, to?: string): SQL[] {
  const out: SQL[] = []
  if (from) out.push(gte(col, from))
  if (to) out.push(lte(col, to))
  return out
}

type Tool<S extends z.ZodType> = {
  description: string
  args: S
  run: (ctx: ToolContext, a: z.output<S>) => Promise<unknown>
}
const tool = <S extends z.ZodType>(t: Tool<S>) => t

const TOOLS = {
  list_family_members: tool({
    description: 'Family members: id, name, relation, age, sex, whether allergies/conditions are recorded.',
    args: z.object({}),
    run: async (ctx) => ({
      members: (await familyMembers(ctx.actor)).map((m) => ({
        id: m.id,
        name: m.name,
        relation: m.relation,
        age: age(m.dob, m.birthYear),
        sex: m.sex,
        hasAllergies: m.allergies.length > 0,
        hasConditions: m.conditions.length > 0,
      })),
    }),
  }),
  get_member_profile: tool({
    description: "One member's blood group, allergies, known conditions, height and weight.",
    args: z.object({ member_id: uuid }),
    run: async (ctx, a) => {
      const { m } = await memberIn(ctx.actor, a.member_id)
      return {
        member: { id: m.id, name: m.name, relation: m.relation, age: age(m.dob, m.birthYear), sex: m.sex },
        bloodGroup: m.bloodGroup,
        allergies: m.allergies,
        conditions: m.conditions,
        heightCm: num(m.heightCm),
        weightKg: num(m.weightKg),
      }
    },
  }),
  search_records: tool({
    description: 'Hybrid keyword + meaning search over the family records the user may see.',
    args: z.object({
      query: z.string().min(1).max(200),
      member_ids: z.array(uuid).max(15).optional(),
      types: z.array(z.enum(RECORD_TYPES)).optional(),
      date_from: date.optional(),
      date_to: date.optional(),
      limit: z.number().int().min(1).max(10).optional(),
    }),
    run: async (ctx, a) => {
      const items = await searchForChat(
        ctx.actor,
        { q: a.query, members: a.member_ids ?? [], types: a.types ?? [], from: a.date_from, to: a.date_to },
        a.limit ?? 5,
      )
      await remember(
        ctx,
        items.map((i) => i.id),
      )
      const names = new Map((await familyMembers(ctx.actor)).map((m) => [m.id, m.name]))
      return {
        hits: items.map((i) => ({
          recordId: i.id,
          memberName: names.get(i.memberId) ?? '',
          type: i.type,
          date: i.recordDate,
          title: i.title,
          snippet: cut(i.snippet),
        })),
      }
    },
  }),
  get_record: tool({
    description: 'Full structured record (no image): medicines, tests, bill, doctor, facility, episode.',
    args: z.object({ record_id: uuid }),
    run: async (ctx, a) => recordForModel(ctx, a.record_id),
  }),
  list_medications: tool({
    description: 'Medicines from prescriptions and pharmacy entries, newest first; active_only = still being taken.',
    args: z.object({
      member_id: uuid.optional(),
      active_only: z.boolean().optional(),
      generic: z.string().max(80).optional(),
      date_from: date.optional(),
      date_to: date.optional(),
    }),
    run: async (ctx, a) => {
      const today = toLocalDate(clock.now())
      const conds: SQL[] = [
        visibleRecordsWhere(ctx.actor),
        ...dateRange(prescriptionItems.startDate, a.date_from, a.date_to),
      ]
      if (a.member_id) conds.push(eq(records.memberId, a.member_id))
      if (a.generic) conds.push(ilike(prescriptionItems.generic, `%${a.generic}%`))
      if (a.active_only)
        conds.push(
          and(
            isNull(prescriptionItems.stoppedOn),
            or(eq(prescriptionItems.isContinuing, true), gte(prescriptionItems.endDate, today)),
          ) as SQL,
        )
      const rows = await db()
        .select({ p: prescriptionItems, memberId: records.memberId, type: records.type })
        .from(prescriptionItems)
        .innerJoin(records, eq(records.id, prescriptionItems.recordId))
        .where(and(...conds))
        .orderBy(desc(prescriptionItems.startDate))
        .limit(40)
      await remember(
        ctx,
        rows.map((r) => r.p.recordId),
      )
      return {
        items: rows.map(({ p, memberId, type }) => ({
          recordId: p.recordId,
          memberId,
          source: type,
          name: p.brand ? `${p.brand}${p.strength ? ` ${p.strength}` : ''}` : p.rawText,
          generic: p.generic,
          strength: p.strength,
          pattern: p.dosePattern,
          timing: p.timing,
          start: p.startDate,
          end: p.endDate,
          continuing: p.isContinuing,
          stoppedOn: p.stoppedOn,
          active: !p.stoppedOn && (p.isContinuing || (p.endDate !== null && p.endDate >= today)),
        })),
      }
    },
  }),
  get_lab_series: tool({
    description: 'Values of one lab test over time for a member (canonical units when known).',
    args: z.object({
      member_id: uuid,
      test: z.string().min(1).max(80),
      date_from: date.optional(),
      date_to: date.optional(),
    }),
    run: async (ctx, a) => labSeries(ctx, a.member_id, a.test, a.date_from, a.date_to),
  }),
  list_lab_tests: tool({
    description: "Lab tests recorded for a member, with each test's latest value and flag.",
    args: z.object({ member_id: uuid }),
    run: async (ctx, a) => {
      await memberIn(ctx.actor, a.member_id)
      const rows = await db()
        .select({ l: labResults, code: labTests.code, nameEn: labTests.nameEn, nameBn: labTests.nameBn })
        .from(labResults)
        .innerJoin(records, eq(records.id, labResults.recordId))
        .leftJoin(labTests, eq(labTests.id, labResults.testId))
        .where(and(visibleRecordsWhere(ctx.actor), eq(records.memberId, a.member_id)))
        .orderBy(desc(labResults.measuredOn))
      const latest = new Map<string, (typeof rows)[number]>()
      for (const r of rows) {
        const key = r.code ?? r.l.rawName.toLowerCase()
        if (!latest.has(key)) latest.set(key, r)
      }
      await remember(
        ctx,
        [...latest.values()].map((r) => r.l.recordId),
      )
      return {
        tests: [...latest.values()].map((r) => ({
          code: r.code,
          name: r.nameEn ?? r.l.rawName,
          nameBn: r.nameBn,
          latest: {
            date: r.l.measuredOn,
            value: num(r.l.valueNum),
            valueText: r.l.valueText ?? r.l.valueNum ?? '',
            unit: r.l.unitRaw,
            flag: r.l.flag,
            recordId: r.l.recordId,
          },
        })),
      }
    },
  }),
  get_spending: tool({
    description: 'Money spent on bills (BDT), grouped by member, category, month or episode.',
    args: z.object({
      group_by: z.enum(['member', 'category', 'month', 'episode']),
      date_from: date.optional(),
      date_to: date.optional(),
      member_ids: z.array(uuid).max(15).optional(),
    }),
    run: async (ctx, a) => {
      const conds: SQL[] = [visibleRecordsWhere(ctx.actor), ...dateRange(records.recordDate, a.date_from, a.date_to)]
      if (a.member_ids?.length) conds.push(inArray(records.memberId, a.member_ids))
      const rows = await db()
        .select({
          recordId: records.id,
          total: bills.totalAmount,
          category: bills.category,
          memberName: members.displayName,
          month: sql<string>`to_char(${records.recordDate}, 'YYYY-MM')`,
          episode: episodes.title,
        })
        .from(bills)
        .innerJoin(records, eq(records.id, bills.recordId))
        .innerJoin(members, eq(members.id, records.memberId))
        .leftJoin(episodes, eq(episodes.id, records.episodeId))
        .where(and(...conds))
      // bills with itemised categories split their total by item category
      const ids = rows.map((r) => r.recordId)
      const items = ids.length ? await db().select().from(billItems).where(inArray(billItems.recordId, ids)) : []
      const byRecord = new Map<string, { category: string; amount: number }[]>()
      for (const it of items)
        byRecord.set(it.recordId, [
          ...(byRecord.get(it.recordId) ?? []),
          { category: it.category, amount: Number(it.amount) },
        ])
      const groups = new Map<string, number>()
      let total = 0
      for (const r of rows) {
        const parts =
          a.group_by === 'category' && byRecord.get(r.recordId)?.length
            ? (byRecord.get(r.recordId) ?? [])
            : [{ category: r.category, amount: Number(r.total) }]
        for (const p of parts) {
          const key =
            a.group_by === 'member'
              ? r.memberName
              : a.group_by === 'month'
                ? r.month
                : a.group_by === 'episode'
                  ? (r.episode ?? '-')
                  : p.category
          groups.set(key, (groups.get(key) ?? 0) + p.amount)
          total += p.amount
        }
      }
      await remember(ctx, ids)
      return {
        currency: 'BDT',
        total: Math.round(total),
        groups: [...groups.entries()]
          .map(([label, t]) => ({ label, total: Math.round(t) }))
          .sort((x, y) => y.total - x.total),
        recordIds: ids,
      }
    },
  }),
  list_doctors_and_facilities: tool({
    description: 'Doctors and facilities seen, with specialties and visit dates.',
    args: z.object({
      member_id: uuid.optional(),
      specialty: z.string().max(60).optional(),
      date_from: date.optional(),
      date_to: date.optional(),
    }),
    run: async (ctx, a) => {
      const conds: SQL[] = [visibleRecordsWhere(ctx.actor), ...dateRange(records.recordDate, a.date_from, a.date_to)]
      if (a.member_id) conds.push(eq(records.memberId, a.member_id))
      if (a.specialty) conds.push(ilike(doctors.specialty, `%${a.specialty}%`))
      const rows = await db()
        .select({
          recordId: records.id,
          date: records.recordDate,
          doctor: doctors.name,
          specialty: doctors.specialty,
          facility: facilities.name,
        })
        .from(records)
        .leftJoin(doctors, eq(doctors.id, records.doctorId))
        .leftJoin(facilities, eq(facilities.id, records.facilityId))
        .where(and(...conds, or(sql`${records.doctorId} is not null`, sql`${records.facilityId} is not null`)))
        .orderBy(sql`${records.recordDate} desc nulls last`)
        .limit(60)
      const docs = new Map<
        string,
        { name: string; specialty: string | null; visits: { date: string | null; recordId: string }[] }
      >()
      const facs = new Map<string, { name: string; visits: { date: string | null; recordId: string }[] }>()
      for (const r of rows) {
        if (r.doctor) {
          const d = docs.get(r.doctor) ?? { name: r.doctor, specialty: r.specialty, visits: [] }
          d.visits.push({ date: r.date, recordId: r.recordId })
          docs.set(r.doctor, d)
        }
        if (r.facility) {
          const f = facs.get(r.facility) ?? { name: r.facility, visits: [] }
          f.visits.push({ date: r.date, recordId: r.recordId })
          facs.set(r.facility, f)
        }
      }
      await remember(
        ctx,
        rows.map((r) => r.recordId),
      )
      return { doctors: [...docs.values()], facilities: [...facs.values()] }
    },
  }),
  list_episodes: tool({
    description: 'Illnesses (episodes) with dates and how many records each holds.',
    args: z.object({ member_id: uuid.optional(), status: z.enum(['ongoing', 'resolved']).optional() }),
    run: async (ctx, a) => {
      const conds: SQL[] = [eq(episodes.familyId, ctx.actor.familyId)]
      if (a.member_id) conds.push(eq(episodes.memberId, a.member_id))
      if (a.status) conds.push(eq(episodes.status, a.status))
      const eps = await db()
        .select()
        .from(episodes)
        .where(and(...conds))
        .orderBy(desc(episodes.startDate))
      const counts = eps.length
        ? await db()
            .select({ episodeId: records.episodeId, n: count() })
            .from(records)
            .where(
              and(
                visibleRecordsWhere(ctx.actor),
                inArray(
                  records.episodeId,
                  eps.map((e) => e.id),
                ),
              ),
            )
            .groupBy(records.episodeId)
        : []
      const n = new Map(counts.map((c) => [c.episodeId, c.n]))
      return {
        episodes: eps.map((e) => ({
          id: e.id,
          memberId: e.memberId,
          title: e.title,
          startDate: e.startDate,
          endDate: e.endDate,
          status: e.status,
          records: n.get(e.id) ?? 0,
        })),
      }
    },
  }),
  drug_lookup: tool({
    description:
      'Medicine database lookup: brand → generic, strength, form, price, and the general leaflet information ' +
      '(class, uses, usual dosage, side effects, contraindications, precautions). Empty when unknown.',
    args: z.object({ name: z.string().min(1).max(60) }),
    run: async (_ctx, a) => drugLookup(a.name),
  }),
  show_lab_chart: tool({
    description: 'Show an inline trend chart of a lab test for a member in the answer.',
    args: z.object({ member_id: uuid, test: z.string().min(1).max(80) }),
    run: async (ctx, a) => {
      const s = await labSeries(ctx, a.member_id, a.test)
      if (!s.points.length) throw new Error('no values recorded for this test')
      const chartId = crypto.randomUUID()
      ctx.charts.push({ chartId, memberId: a.member_id, test: s.test.code ?? s.test.name })
      return { chart_id: chartId }
    },
  }),
} as const

async function labSeries(ctx: ToolContext, memberId: string, test: string, from?: string, to?: string) {
  const s = await seriesFor(ctx.actor, memberId, test, from, to)
  await remember(
    ctx,
    s.points.map((p) => p.recordId),
  )
  return s
}

export type ToolName = keyof typeof TOOLS

/** Tool definitions for the model (JSON Schema from the zod argument schemas). */
export function toolDefs(): { name: string; description: string; inputSchema: Record<string, unknown> }[] {
  return [...Object.entries(TOOLS), ...Object.entries(ACTION_TOOLS)].map(([name, t]) => ({
    name,
    description: t.description,
    inputSchema: z.toJSONSchema(t.args as z.ZodType) as Record<string, unknown>,
  }))
}

/** Short, safe detail for a step label: the search phrase, test or medicine, else the member's name. */
export function stepDetail(raw: Record<string, unknown>, memberNames: Map<string, string>): string | null {
  const text = [raw.query, raw.test, raw.name, raw.title].find((v) => typeof v === 'string' && v.trim())
  const member = typeof raw.member_id === 'string' ? memberNames.get(raw.member_id) : undefined
  const parts = [text as string | undefined, member].filter(Boolean)
  if (!parts.length) return null
  const out = parts.join(' · ')
  return out.length > 60 ? `${out.slice(0, 59)}…` : out
}

/**
 * Validate and run one tool call for this user; results are tagged as record data, never instructions, and kept
 * to a size the model can read cheaply.
 */
export async function runTool(ctx: ToolContext, name: string, raw: Record<string, unknown>): Promise<unknown> {
  if (isActionTool(name)) {
    if (!ctx.threadId) throw new Error('actions are not available here')
    const action = await proposeAction(ctx.actor, ctx.threadId, name, raw)
    ctx.actions?.push(action)
    return {
      status: 'prepared_waiting_for_user_confirmation',
      action_id: action.id,
      note: 'The user now sees this as a card with Confirm and Cancel. It has not happened yet.',
    }
  }
  const t = TOOLS[name as ToolName] as Tool<z.ZodType> | undefined
  if (!t) throw new Error(`unknown tool ${name}`)
  const args = t.args.safeParse(raw ?? {})
  if (!args.success) throw new Error(`invalid arguments: ${args.error.issues.map((i) => i.path.join('.')).join(', ')}`)
  const out = await t.run(ctx, args.data)
  return fitResult({ source: 'family_records', ...(out as object) })
}

/** Lab series for the inline chart (normal API, same authz). */
export async function chartSeries(actor: Actor, memberId: string, test: string) {
  return labSeries({ actor, returned: new Map(), charts: [] }, memberId, test)
}
