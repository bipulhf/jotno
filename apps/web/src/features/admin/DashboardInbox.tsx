import { formatNumber, formatRelative, formatTaka } from '@jotno/shared/format'
import type { AdminPaymentRow } from '@jotno/shared/types/admin'
import { Banknote, Bug, Check, CircleCheck, Inbox, MousePointerClick, TriangleAlert, X } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { Sheet } from '~/components/ui/Sheet'
import { Skeleton, SkeletonFrame } from '~/components/ui/Skeleton'
import { useIsDesktop } from '~/hooks/use-media-query'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { InboxDetail } from './InboxDetail'
import { type InboxGroup, type InboxItem, type InboxTab, useInboxItems } from './inbox-items'
import { usePaymentReview } from './payment-actions'
import { planLabel } from './plan-label'

const CHIP = 'inline-flex size-10 shrink-0 items-center justify-center rounded-xl'
const GRID = 'grid gap-3 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-4'

/** "Needs you [n] | Done": which side of the inbox is showing. */
function InboxTabs({ tab, count, onChange }: { tab: InboxTab; count: number; onChange: (t: InboxTab) => void }) {
  const { t, locale } = useI18n()
  return (
    <div
      role="radiogroup"
      aria-label={t('admin.inbox.show')}
      className="border border-line flex rounded-full bg-surface p-1"
    >
      {(['needs', 'done'] as const).map((v) => {
        const on = v === tab
        return (
          // biome-ignore lint/a11y/useSemanticElements: segmented radio
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(v)}
            className={cn(
              'press flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors',
              on ? 'bg-primary text-on-primary' : 'text-ink-2 hover:text-ink',
            )}
          >
            {t(`admin.inbox.${v}`)}
            {v === 'needs' && count > 0 ? (
              <span
                className={cn(
                  'min-w-6 rounded-full px-1.5 text-xs font-bold tabular',
                  on ? 'bg-on-primary/20 text-on-primary' : 'bg-high-bg text-high',
                )}
              >
                {formatNumber(count, locale)}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

/** Icon chip, title, one line of context and the time for one queue row. */
function rowParts(item: InboxItem, t: (k: string) => string, locale: 'bn' | 'en') {
  if (item.kind === 'payment') {
    const p = item.payment
    const chip =
      p.status === 'pending'
        ? { cls: 'bg-amber-bg text-amber', icon: <Banknote size={20} aria-hidden /> }
        : p.status === 'approved'
          ? { cls: 'bg-success-bg text-success-ink', icon: <CircleCheck size={20} aria-hidden /> }
          : { cls: 'bg-high-bg text-high', icon: <X size={20} aria-hidden /> }
    return {
      chip,
      title: p.familyName,
      sub: `${planLabel(p.planCode, t)} · ${t(`plan.period.${p.period}`)}`,
      amount: formatTaka(p.amountBdt, locale),
    }
  }
  if (item.kind === 'job')
    return {
      chip: { cls: 'bg-high-bg text-high', icon: <TriangleAlert size={20} aria-hidden /> },
      title: <span className="font-mono text-sm">{item.job.type}</span>,
      sub: item.job.lastError ?? t('admin.inbox.noError'),
      amount: null,
    }
  const r = item.report
  return {
    chip:
      r.status === 'fixed'
        ? { cls: 'bg-success-bg text-success-ink', icon: <Check size={20} aria-hidden /> }
        : { cls: 'bg-sunken text-ink', icon: <Bug size={20} aria-hidden /> },
    title: r.user?.name ?? t('admin.bugs.deletedUser'),
    sub: r.message,
    amount: null,
  }
}

function QueueRow({ item, selected, onPick }: { item: InboxItem; selected: boolean; onPick: () => void }) {
  const { t, locale } = useI18n()
  const { chip, title, sub, amount } = rowParts(item, t, locale)
  return (
    <button
      type="button"
      onClick={onPick}
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'press flex min-h-16 w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition-colors',
        selected ? 'bg-ink/6' : 'hover:bg-sunken',
      )}
    >
      <span className={cn(CHIP, chip.cls)}>{chip.icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-ink">{title}</span>
        <span className="block truncate text-sm text-ink-2">{sub}</span>
      </span>
      <span className="shrink-0 text-right">
        {amount ? <span className="block font-heading font-semibold text-ink tabular">{amount}</span> : null}
        <span className="block text-xs text-ink-2">{formatRelative(new Date(item.at), new Date(), locale)}</span>
      </span>
    </button>
  )
}

const GROUP_LABEL: Record<InboxTab, Record<InboxItem['kind'], string>> = {
  needs: { payment: 'admin.inbox.groupPayments', job: 'admin.inbox.groupJobs', bug: 'admin.inbox.groupBugs' },
  done: { payment: 'admin.inbox.groupPaymentsDone', job: 'admin.inbox.groupJobs', bug: 'admin.inbox.groupBugsDone' },
}

function QueueList({
  tab,
  groups,
  selected,
  onPick,
}: {
  tab: InboxTab
  groups: InboxGroup[]
  selected: string | null
  onPick: (key: string) => void
}) {
  const { t, locale } = useI18n()
  return (
    <div className="border border-line min-w-0 overflow-hidden rounded-card bg-surface">
      {groups.map((g) => {
        const oldest = g.items[0]
        const waiting = g.kind === 'payment' && tab === 'needs' && oldest?.kind === 'payment'
        return (
          <section key={g.kind} aria-labelledby={`inbox-g-${g.kind}`} className="border-t border-line first:border-t-0">
            <h3
              id={`inbox-g-${g.kind}`}
              className="flex items-baseline justify-between gap-2 px-4 pt-3.5 pb-1 text-sm font-semibold text-ink-2"
            >
              {t(GROUP_LABEL[tab][g.kind])}
              <span className="tabular">{formatNumber(g.items.length, locale)}</span>
            </h3>
            {waiting ? (
              <p className="px-4 pb-1 text-xs text-ink-2">
                {t('admin.dash.attnPaymentsHint', {
                  amount: formatTaka(
                    g.items.reduce((a, i) => a + (i.kind === 'payment' ? i.payment.amountBdt : 0), 0),
                    locale,
                  ),
                  when: formatRelative(new Date(oldest.at), new Date(), locale),
                })}
              </p>
            ) : null}
            <ul className="px-1.5 pb-1.5">
              {g.items.map((it) => (
                <li key={it.key}>
                  <QueueRow item={it} selected={it.key === selected} onPick={() => onPick(it.key)} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function InboxSkeleton() {
  return (
    <SkeletonFrame className={GRID}>
      <div className="border border-line space-y-1 rounded-card bg-surface p-1.5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 px-2.5 py-2.5">
            <Skeleton className="size-10 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
      <div className="border border-line hidden space-y-5 rounded-card bg-surface p-6 lg:block">
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-10 w-1/4" />
        <div className="grid grid-cols-2 gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 rounded-2xl" />
          ))}
        </div>
      </div>
    </SkeletonFrame>
  )
}

const KIND_LABEL: Record<InboxItem['kind'], string> = {
  payment: 'admin.inbox.kindPayment',
  job: 'admin.inbox.kindJob',
  bug: 'admin.inbox.kindBug',
}

/**
 * The dashboard inbox (01 §14): what is waiting on the admin, worked through one item at a time. Laptops: the
 * queue on the left, the picked item beside it. Phones: the queue full width; an item opens in a sheet.
 */
export function DashboardInbox() {
  const { t } = useI18n()
  const desktop = useIsDesktop()
  const [tab, setTab] = useState<InboxTab>('needs')
  const [selected, setSelected] = useState<string | null>(null)
  const inbox = useInboxItems(tab)
  const review = usePaymentReview()
  const list = inbox.items
  const idx = list.findIndex((i) => i.key === selected)
  const current = list[idx] ?? null
  // the phone sheet keeps showing the last item while it slides away
  const last = useRef<InboxItem | null>(null)
  if (current) last.current = current
  const shown = current ?? last.current

  const afterHandled = (key: string) => () => {
    const i = list.findIndex((it) => it.key === key)
    setSelected(list[i + 1]?.key ?? list[i - 1]?.key ?? null)
  }
  const detail = (item: InboxItem, inSheet: boolean): ReactNode => (
    <InboxDetail
      key={item.key}
      item={item}
      inSheet={inSheet}
      hasNext={idx >= 0 && idx < list.length - 1}
      onNext={() => setSelected(list[idx + 1]?.key ?? null)}
      onHandled={afterHandled(item.key)}
      review={review}
      onReject={(row: AdminPaymentRow) => {
        // phones: one sheet at a time, so the detail closes before the reason sheet opens
        if (!desktop) setSelected(null)
        review.startReject(row, desktop ? afterHandled(item.key) : undefined)
      }}
    />
  )

  let body: ReactNode
  if (inbox.isPending) body = <InboxSkeleton />
  else if (inbox.error) body = <ErrorState message={errorMessage(inbox.error, t)} onRetry={inbox.refetch} />
  else if (!list.length)
    body =
      tab === 'needs' ? (
        <EmptyState
          icon={<CircleCheck size={26} aria-hidden />}
          title={t('admin.inbox.caughtUp')}
          body={t('admin.inbox.caughtUpBody')}
          className="border border-line"
        />
      ) : (
        <EmptyState
          icon={<Inbox size={26} aria-hidden />}
          title={t('admin.inbox.doneEmpty')}
          body={t('admin.inbox.doneEmptyBody')}
          className="border border-line"
        />
      )
  else
    body = (
      <div className={GRID}>
        <QueueList tab={tab} groups={inbox.groups} selected={selected} onPick={setSelected} />
        {desktop ? (
          <div className="lg:sticky lg:top-6">
            {current ? (
              detail(current, false)
            ) : (
              <EmptyState
                icon={<MousePointerClick size={26} aria-hidden />}
                title={t('admin.inbox.pick')}
                body={t('admin.inbox.pickBody')}
                className="border border-line min-h-80 justify-center"
              />
            )}
          </div>
        ) : null}
      </div>
    )

  return (
    <section aria-labelledby="inbox-h" className="space-y-3">
      <h2 id="inbox-h" className="sr-only">
        {t('admin.inbox.queue')}
      </h2>
      <div className="lg:w-[340px]">
        <InboxTabs
          tab={tab}
          count={inbox.needsCount}
          onChange={(v) => {
            setTab(v)
            setSelected(null)
          }}
        />
      </div>
      {body}
      {desktop ? null : (
        <Sheet
          open={current !== null}
          onOpenChange={(o) => !o && setSelected(null)}
          title={shown ? t(KIND_LABEL[shown.kind]) : ''}
        >
          {shown ? detail(shown, true) : null}
        </Sheet>
      )}
      {review.rejectSheet}
    </section>
  )
}
