import type { AdminJob, AdminPaymentRow } from '@jotno/shared/types/admin'
import type { AdminBugReportDto } from '@jotno/shared/types/feedback'
import { useAdmin } from './queries'

export type InboxTab = 'needs' | 'done'

export type InboxItem =
  | { kind: 'payment'; key: string; at: string; payment: AdminPaymentRow }
  | { kind: 'job'; key: string; at: string; job: AdminJob }
  | { kind: 'bug'; key: string; at: string; report: AdminBugReportDto }

export type InboxGroup = { kind: InboxItem['kind']; items: InboxItem[] }

const oldestFirst = (a: InboxItem, b: InboxItem) => a.at.localeCompare(b.at)
const newestFirst = (a: InboxItem, b: InboxItem) => b.at.localeCompare(a.at)

const payment = (p: AdminPaymentRow, at: string): InboxItem => ({
  kind: 'payment',
  key: `payment:${p.id}`,
  at,
  payment: p,
})
const bug = (r: AdminBugReportDto, at: string): InboxItem => ({ kind: 'bug', key: `bug:${r.id}`, at, report: r })

/**
 * The dashboard inbox, built only from the screens' own queries (same keys, so opening Payments, Jobs or
 * Bug reports afterwards is instant). "Needs you": payments waiting to be checked, failed jobs and open
 * problem reports, oldest first. "Done": checked payments and fixed reports, newest first. Failed jobs that
 * are retried leave the list, so they have no "done" side.
 */
export function useInboxItems(tab: InboxTab) {
  const payments = useAdmin<{ payments: AdminPaymentRow[] }>('/payments')
  const jobs = useAdmin<{ jobs: AdminJob[] }>('/jobs')
  const open = useAdmin<{ reports: AdminBugReportDto[] }>('/bug-reports?status=open')
  const fixed = useAdmin<{ reports: AdminBugReportDto[] }>('/bug-reports?status=fixed', { enabled: tab === 'done' })

  const allPayments = payments.data?.payments ?? []
  const needs: InboxGroup[] = [
    {
      kind: 'payment',
      items: allPayments
        .filter((p) => p.status === 'pending')
        .map((p) => payment(p, p.createdAt))
        .sort(oldestFirst),
    },
    {
      kind: 'job',
      items: (jobs.data?.jobs ?? [])
        .map((j): InboxItem => ({ kind: 'job', key: `job:${j.id}`, at: j.createdAt, job: j }))
        .sort(oldestFirst),
    },
    { kind: 'bug', items: (open.data?.reports ?? []).map((r) => bug(r, r.createdAt)).sort(oldestFirst) },
  ]
  const done: InboxGroup[] = [
    {
      kind: 'payment',
      items: allPayments
        .filter((p) => p.status !== 'pending')
        .map((p) => payment(p, p.reviewedAt ?? p.createdAt))
        .sort(newestFirst),
    },
    {
      kind: 'bug',
      items: (fixed.data?.reports ?? []).map((r) => bug(r, r.fixedAt ?? r.createdAt)).sort(newestFirst),
    },
  ]

  const queries = tab === 'needs' ? [payments, jobs, open] : [payments, fixed]
  const groups = (tab === 'needs' ? needs : done).filter((g) => g.items.length > 0)
  const failed = queries.find((q) => q.isError)
  return {
    groups,
    items: groups.flatMap((g) => g.items),
    needsCount: needs.reduce((a, g) => a + g.items.length, 0),
    isPending: queries.some((q) => q.isPending),
    error: failed?.error ?? null,
    refetch: () => {
      for (const q of queries) if (q.isError) void q.refetch()
    },
  }
}
