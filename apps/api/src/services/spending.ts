import { members } from '@jotno/db/schema/identity'
import { billItems, bills, episodes, records } from '@jotno/db/schema/records'
import { clock } from '@jotno/shared/clock'
import { toLocalDate } from '@jotno/shared/dates'
import type { SpendingDto } from '@jotno/shared/types/health'
import { and, eq, gte, inArray, lte, type SQL } from 'drizzle-orm'
import type { Actor } from '../authz/actor'
import { visibleRecordsWhere } from '../authz/records'
import { db } from '../db'

type Row = {
  recordId: string
  title: string | null
  date: string | null
  total: string
  category: string
  claim: string
  reimbursed: string | null
  memberId: string
  memberName: string
  colorIndex: number
  episodeId: string | null
  episodeTitle: string | null
}

const add = <K>(m: Map<K, number>, k: K, v: number) => m.set(k, (m.get(k) ?? 0) + v)
const round = (n: number) => Math.round(n)

/** Spending page (01 §7.3): totals, month bars, breakdowns, claimable-not-claimed. Visible bills only. */
export async function spendingSummary(
  actor: Actor,
  f: { from?: string | undefined; to?: string | undefined; members?: string[] | undefined },
): Promise<SpendingDto> {
  const today = toLocalDate(clock.now())
  const from = f.from ?? `${today.slice(0, 4)}-01-01`
  const to = f.to ?? today
  const yearStart = `${today.slice(0, 4)}-01-01`
  const base: SQL[] = [visibleRecordsWhere(actor)]
  if (f.members?.length) base.push(inArray(records.memberId, f.members))
  const rows: Row[] = await db()
    .select({
      recordId: records.id,
      title: records.title,
      date: records.recordDate,
      total: bills.totalAmount,
      category: bills.category,
      claim: bills.claimStatus,
      reimbursed: bills.reimbursedAmount,
      memberId: records.memberId,
      memberName: members.displayName,
      colorIndex: members.colorIndex,
      episodeId: records.episodeId,
      episodeTitle: episodes.title,
    })
    .from(bills)
    .innerJoin(records, eq(records.id, bills.recordId))
    .innerJoin(members, eq(members.id, records.memberId))
    .leftJoin(episodes, eq(episodes.id, records.episodeId))
    // the range, plus this year (for the "this month / this year" totals)
    .where(
      and(
        ...base,
        gte(records.recordDate, from < yearStart ? from : yearStart),
        lte(records.recordDate, to > today ? to : today),
      ),
    )
  const inRange = (d: string | null) => d !== null && d >= from && d <= to
  const ids = rows.map((r) => r.recordId)
  const items = ids.length ? await db().select().from(billItems).where(inArray(billItems.recordId, ids)) : []
  const itemsBy = new Map<string, { category: string; amount: number }[]>()
  for (const it of items)
    itemsBy.set(it.recordId, [
      ...(itemsBy.get(it.recordId) ?? []),
      { category: it.category, amount: Number(it.amount) },
    ])

  let total = 0
  let thisMonth = 0
  let thisYear = 0
  let reimbursed = 0
  const byMonth = new Map<string, number>()
  const byMember = new Map<string, number>()
  const byCategory = new Map<string, number>()
  const byEpisode = new Map<string, number>()
  const claimable: SpendingDto['claimable']['bills'] = []
  for (const r of rows) {
    const amount = Number(r.total)
    if (r.date?.slice(0, 7) === today.slice(0, 7)) thisMonth += amount
    if (r.date?.slice(0, 4) === today.slice(0, 4)) thisYear += amount
    if (!inRange(r.date)) continue
    total += amount
    add(byMonth, (r.date as string).slice(0, 7), amount)
    add(byMember, r.memberId, amount)
    const parts = itemsBy.get(r.recordId)?.length ? (itemsBy.get(r.recordId) ?? []) : [{ category: r.category, amount }]
    for (const p of parts) add(byCategory, p.category, p.amount)
    if (r.episodeId) add(byEpisode, r.episodeId, amount)
    if (r.claim === 'claimable')
      claimable.push({
        recordId: r.recordId,
        title: r.title ?? '',
        date: r.date,
        amount: round(amount),
        memberName: r.memberName,
      })
    if (r.claim === 'reimbursed') reimbursed += Number(r.reimbursed ?? r.total)
  }
  // month bars cover the whole range, zeros included (max 24 months)
  const months: string[] = []
  for (let y = Number(from.slice(0, 4)), m = Number(from.slice(5, 7)); months.length < 24; m++) {
    if (m > 12) {
      m = 1
      y++
    }
    const key = `${y}-${String(m).padStart(2, '0')}`
    if (key > to.slice(0, 7)) break
    months.push(key)
  }
  const memberInfo = new Map(rows.map((r) => [r.memberId, { name: r.memberName, colorIndex: r.colorIndex }]))
  const episodeTitle = new Map(rows.map((r) => [r.episodeId, r.episodeTitle]))
  const sorted = <K>(m: Map<K, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])
  return {
    from,
    to,
    total: round(total),
    thisMonth: round(thisMonth),
    thisYear: round(thisYear),
    byMonth: months.map((month) => ({ month, total: round(byMonth.get(month) ?? 0) })),
    byMember: sorted(byMember).map(([memberId, t]) => ({
      memberId,
      name: memberInfo.get(memberId)?.name ?? '',
      colorIndex: memberInfo.get(memberId)?.colorIndex ?? 0,
      total: round(t),
    })),
    byCategory: sorted(byCategory).map(([category, t]) => ({ category, total: round(t) })),
    byEpisode: sorted(byEpisode).map(([episodeId, t]) => ({
      episodeId,
      title: episodeTitle.get(episodeId) ?? '',
      total: round(t),
    })),
    claimable: { total: round(claimable.reduce((n, b) => n + b.amount, 0)), bills: claimable },
    reimbursed: round(reimbursed),
  }
}
