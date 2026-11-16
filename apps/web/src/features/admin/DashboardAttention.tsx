import { formatRelative, formatTaka } from '@jotno/shared/format'
import type { AdminDashboardDto, AdminPaymentRow } from '@jotno/shared/types/admin'
import type { AdminBugReportDto } from '@jotno/shared/types/feedback'
import { Link } from '@tanstack/react-router'
import { Banknote, Bug, ChevronRight, CircleCheck, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { useAdmin } from './queries'

type Item = {
  key: string
  to: string
  icon: ReactNode
  title: string
  hint: string
  tone: 'warning' | 'danger' | 'plain'
}

const TONE = {
  warning: { card: 'border-amber/40 bg-amber-bg', icon: 'bg-sun text-on-accent' },
  danger: { card: 'border-high/40 bg-high-bg', icon: 'bg-high text-surface' },
  plain: { card: 'border-line bg-surface', icon: 'bg-lilac text-on-accent' },
} as const

/** Top of the admin dashboard: what is waiting on the admin right now, each a link to where it is handled. */
export function DashboardAttention({ dash }: { dash: AdminDashboardDto }) {
  const { t, locale } = useI18n()
  // same keys as the Payments and Bug reports screens, so opening them is instant
  const payments = useAdmin<{ payments: AdminPaymentRow[] }>('/payments', { enabled: dash.pendingPayments > 0 })
  const bugs = useAdmin<{ reports: AdminBugReportDto[] }>('/bug-reports?status=open')
  const items: Item[] = []

  if (dash.pendingPayments > 0) {
    const waiting = (payments.data?.payments ?? []).filter((p) => p.status === 'pending')
    const oldest = waiting.at(-1)
    items.push({
      key: 'payments',
      to: '/admin/payments',
      icon: <Banknote size={20} aria-hidden />,
      title: t('admin.dash.attnPayments', { count: dash.pendingPayments }),
      hint: oldest
        ? t('admin.dash.attnPaymentsHint', {
            amount: formatTaka(
              waiting.reduce((a, p) => a + p.amountBdt, 0),
              locale,
            ),
            when: formatRelative(new Date(oldest.createdAt), new Date(), locale),
          })
        : '',
      tone: 'warning',
    })
  }
  if (dash.jobs.failed > 0)
    items.push({
      key: 'jobs',
      to: '/admin/jobs',
      icon: <TriangleAlert size={20} aria-hidden />,
      title: t('admin.dash.attnJobs', { count: dash.jobs.failed }),
      hint: t('admin.dash.attnJobsHint'),
      tone: 'danger',
    })
  const openBugs = bugs.data?.reports.length ?? 0
  if (openBugs > 0)
    items.push({
      key: 'bugs',
      to: '/admin/bugs',
      icon: <Bug size={20} aria-hidden />,
      title: t('admin.dash.attnBugs', { count: openBugs }),
      hint: t('admin.dash.attnBugsHint'),
      tone: 'plain',
    })

  return (
    <section aria-labelledby="attn-h" className="space-y-2">
      <h2 id="attn-h" className="font-heading text-md font-semibold">
        {t('admin.dash.attention')}
      </h2>
      {items.length ? (
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((it) => (
            <li key={it.key} className="min-w-0">
              <Link
                to={it.to}
                className={cn(
                  'press hover-lift flex min-h-16 items-center gap-3 rounded-card border p-3.5 shadow-soft',
                  TONE[it.tone].card,
                )}
              >
                <span
                  className={cn(
                    'inline-flex size-10 shrink-0 items-center justify-center rounded-xl',
                    TONE[it.tone].icon,
                  )}
                >
                  {it.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{it.title}</span>
                  {it.hint ? <span className="block text-sm text-ink-2">{it.hint}</span> : null}
                </span>
                <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-3" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex min-h-14 items-center gap-3 rounded-card border border-line bg-surface p-3.5 text-ink-2 shadow-soft">
          <CircleCheck size={20} aria-hidden className="shrink-0 text-success-ink" />
          {t('admin.dash.allClear')}
        </p>
      )}
    </section>
  )
}
