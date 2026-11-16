import { formatDate, formatNumber, formatRelative, formatTaka, formatTime } from '@jotno/shared/format'
import { formatBdPhone } from '@jotno/shared/phone'
import type { AdminJob, AdminPaymentRow } from '@jotno/shared/types/admin'
import type { AdminBugReportDto } from '@jotno/shared/types/feedback'
import { Link } from '@tanstack/react-router'
import { Bug, Check, ChevronRight, RotateCcw, TriangleAlert, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, buttonClass } from '~/components/ui/Button'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { EntityAvatar } from './AdminBits'
import { bugFacts, useBugStatus } from './bug-report-actions'
import type { InboxItem } from './inbox-items'
import { useRetryJobs } from './job-actions'
import { PaymentStatusPill } from './PaymentStatusPill'
import { Pill } from './Pill'
import { CopyTrxButton, type PaymentReview } from './payment-actions'
import { planLabel } from './plan-label'

export type DetailProps = {
  item: InboxItem
  /** Inside the phone sheet: no card of its own (the sheet is the card). */
  inSheet?: boolean
  hasNext: boolean
  onNext: () => void
  /** The item was dealt with (approved, retried, marked fixed): move on. */
  onHandled: () => void
  review: PaymentReview
  onReject: (row: AdminPaymentRow) => void
}

const when = (iso: string, locale: 'bn' | 'en') =>
  `${formatDate(iso, locale, 'dayMonth')}, ${formatTime(new Date(iso), locale)}`

/** The selected inbox item: its facts and what can be done about it. */
export function InboxDetail(props: DetailProps) {
  const { item } = props
  return (
    <article
      aria-labelledby="inbox-detail-h"
      className={cn('space-y-5', !props.inSheet && 'border border-line rounded-card bg-surface p-5 md:p-6')}
    >
      {item.kind === 'payment' ? (
        <PaymentDetail {...props} row={item.payment} />
      ) : item.kind === 'job' ? (
        <JobDetail {...props} job={item.job} />
      ) : (
        <BugDetail {...props} report={item.report} />
      )}
    </article>
  )
}

function Head({ icon, title, sub, status }: { icon: ReactNode; title: ReactNode; sub: ReactNode; status: ReactNode }) {
  return (
    <header className="flex items-start gap-3">
      {icon}
      <div className="min-w-0 flex-1">
        <h2 id="inbox-detail-h" className="font-heading text-lg leading-tight font-semibold break-words text-ink">
          {title}
        </h2>
        <p className="mt-0.5 text-sm text-ink-2">{sub}</p>
      </div>
      <span className="shrink-0 pt-0.5">{status}</span>
    </header>
  )
}

function Facts({ facts }: { facts: [string, ReactNode, boolean?][] }) {
  return (
    <dl className="grid grid-cols-2 gap-2">
      {facts.map(([k, v, wide]) => (
        <div key={k} className={cn('min-w-0 rounded-2xl bg-sunken px-3.5 py-2.5', wide && 'col-span-2')}>
          <dt className="text-xs text-ink-2">{k}</dt>
          <dd className="mt-0.5 font-semibold break-words text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Actions({ children, hasNext, onNext }: { children?: ReactNode; hasNext: boolean; onNext: () => void }) {
  const { t } = useI18n()
  return (
    <div className="flex flex-wrap items-center gap-2">
      {children}
      {hasNext ? (
        // chevron after the label; a row of its own on phones
        <Button
          variant="ghost"
          className="ml-auto basis-full flex-row-reverse whitespace-nowrap sm:basis-auto"
          icon={<ChevronRight size={18} aria-hidden />}
          onClick={onNext}
        >
          {t('admin.inbox.next')}
        </Button>
      ) : null}
    </div>
  )
}

const CHIP = 'inline-flex size-10 shrink-0 items-center justify-center rounded-xl'

function PaymentDetail({ row, hasNext, onNext, onHandled, review, onReject }: DetailProps & { row: AdminPaymentRow }) {
  const { t, locale } = useI18n()
  const plan = `${planLabel(row.planCode, t)} · ${t(`plan.period.${row.period}`)}`
  const facts: [string, ReactNode, boolean?][] = [
    [
      'TrxID',
      <span key="trx" className="-my-2 flex items-center justify-between gap-1">
        <span className="font-mono tracking-wide">{row.trxId}</span>
        <CopyTrxButton trx={row.trxId} className="-mr-2" />
      </span>,
      true,
    ],
    [t('admin.inbox.sentFrom'), formatBdPhone(row.senderPhone, locale)],
    [t('admin.inbox.sentAt'), when(row.createdAt, locale)],
    [t('admin.col.plan'), plan],
  ]
  if (row.reviewedAt) facts.push([t('admin.inbox.checkedAt'), when(row.reviewedAt, locale)])
  if (row.adminNote) facts.push([t('admin.payments.reason'), row.adminNote, true])
  return (
    <>
      <Head
        icon={<EntityAvatar id={row.familyId} name={row.familyName} size={40} />}
        title={
          <Link
            to="/admin/families/$familyId"
            params={{ familyId: row.familyId }}
            className="underline-offset-4 hover:text-primary hover:underline"
          >
            {row.familyName}
          </Link>
        }
        sub={plan}
        status={<PaymentStatusPill status={row.status} />}
      />
      <div>
        <p className="text-sm text-ink-2">{t('admin.col.amount')}</p>
        <p className="font-heading text-[2.5rem] leading-none font-extrabold tracking-tight text-ink tabular">
          {formatTaka(row.amountBdt, locale)}
        </p>
      </div>
      <Facts facts={facts} />
      <Actions hasNext={hasNext} onNext={onNext}>
        {row.status === 'pending' ? (
          <>
            <Button
              variant="cta"
              className="flex-1 whitespace-nowrap sm:flex-none"
              icon={<Check size={18} aria-hidden />}
              loading={review.busy === row.id}
              onClick={() => void review.approve(row, onHandled)}
            >
              {t('admin.payments.approve')}
            </Button>
            <Button
              variant="destructiveOutline"
              className="flex-1 whitespace-nowrap sm:flex-none"
              icon={<X size={18} aria-hidden />}
              onClick={() => onReject(row)}
            >
              {t('admin.payments.reject')}
            </Button>
          </>
        ) : null}
      </Actions>
    </>
  )
}

function JobDetail({ job, hasNext, onNext, onHandled }: DetailProps & { job: AdminJob }) {
  const { t, locale } = useI18n()
  const { busy, retry } = useRetryJobs()
  return (
    <>
      <Head
        icon={
          <span className={cn(CHIP, 'bg-high-bg text-high')}>
            <TriangleAlert size={20} aria-hidden />
          </span>
        }
        title={<span className="font-mono text-md">{job.type}</span>}
        sub={formatRelative(new Date(job.createdAt), new Date(), locale)}
        status={<Pill tone="danger">{t('admin.jobs.failedNow')}</Pill>}
      />
      <div className="space-y-1">
        <p className="text-sm text-ink-2">{t('admin.jobs.error')}</p>
        <code className="block rounded-2xl bg-high-bg px-3.5 py-2.5 font-mono text-sm break-all whitespace-pre-wrap text-high">
          {job.lastError ?? t('admin.inbox.noError')}
        </code>
      </div>
      <Facts
        facts={[
          [t('admin.jobs.tries'), formatNumber(job.attempts, locale)],
          [t('admin.col.created'), when(job.createdAt, locale)],
        ]}
      />
      <Actions hasNext={hasNext} onNext={onNext}>
        <Button
          variant="cta"
          className="flex-1 whitespace-nowrap sm:flex-none"
          icon={<RotateCcw size={18} aria-hidden />}
          loading={busy === job.id}
          onClick={async () => {
            if (await retry([job.id], job.id)) onHandled()
          }}
        >
          {t('action.retry')}
        </Button>
        <Link to="/admin/jobs" className={cn(buttonClass('secondary'), 'flex-1 whitespace-nowrap sm:flex-none')}>
          {t('admin.inbox.openJobs')}
        </Link>
      </Actions>
    </>
  )
}

function BugDetail({ report: r, hasNext, onNext, onHandled }: DetailProps & { report: AdminBugReportDto }) {
  const { t, locale } = useI18n()
  const { busy, setStatus } = useBugStatus(r.id)
  return (
    <>
      <Head
        icon={
          <span className={cn(CHIP, 'bg-tint text-primary')}>
            <Bug size={20} aria-hidden />
          </span>
        }
        title={
          r.user ? (
            <Link
              to="/admin/users/$userId"
              params={{ userId: r.user.id }}
              className="underline-offset-4 hover:text-primary hover:underline"
            >
              {r.user.name}
            </Link>
          ) : (
            t('admin.bugs.deletedUser')
          )
        }
        sub={[r.family?.name, when(r.createdAt, locale)].filter(Boolean).join(' · ')}
        status={
          r.status === 'fixed' ? (
            <Pill>
              <Check size={14} aria-hidden />
              {t('admin.bugs.fixed')}
            </Pill>
          ) : (
            <Pill tone="danger">{t('admin.bugs.open')}</Pill>
          )
        }
      />
      <p className="break-words whitespace-pre-wrap text-ink">{r.message}</p>
      <Facts facts={bugFacts(r, t).map(([k, v]) => [k, v, true])} />
      <Actions hasNext={hasNext} onNext={onNext}>
        {r.status === 'open' ? (
          <Button
            variant="cta"
            className="flex-1 whitespace-nowrap sm:flex-none"
            icon={<Check size={18} aria-hidden />}
            loading={busy}
            onClick={async () => {
              if (await setStatus('fixed')) onHandled()
            }}
          >
            {t('admin.bugs.markFixed')}
          </Button>
        ) : (
          <Button
            variant="secondary"
            className="flex-1 whitespace-nowrap sm:flex-none"
            icon={<RotateCcw size={18} aria-hidden />}
            loading={busy}
            onClick={async () => {
              if (await setStatus('open')) onHandled()
            }}
          >
            {t('admin.bugs.reopen')}
          </Button>
        )}
        <Link to="/admin/bugs" className={cn(buttonClass('secondary'), 'flex-1 whitespace-nowrap sm:flex-none')}>
          {t('admin.inbox.openBugs')}
        </Link>
      </Actions>
    </>
  )
}
