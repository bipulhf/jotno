import { formatNumber, formatTaka } from '@jotno/shared/format'
import type { MemberDto } from '@jotno/shared/types/api'
import { Link } from '@tanstack/react-router'
import {
  Bell,
  Camera,
  ChevronRight,
  CircleCheck,
  FileSearch,
  MessageCircleQuestion,
  ShoppingBag,
  Wallet,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useAddSheet } from '~/components/shell/add-sheet-context'
import { buttonClass } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { Skeleton, SkeletonFrame } from '~/components/ui/Skeleton'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { useInbox } from '~/lib/record-queries'
import { useSpending } from '../health/queries'
import { clockText } from '../reminders/clock-text'
import { dhakaDay, useReminders } from '../reminders/queries'

const CARD = 'flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-surface p-4'
const LINK_CARD = cn(CARD, 'press transition-colors hover:bg-sunken')

function Chip({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-xl', tone)}>{children}</span>
  )
}

function Text({ title, sub }: { title: ReactNode; sub?: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="font-semibold text-ink">{title}</span>
      {sub ? <span className="text-sm text-ink-2">{sub}</span> : null}
    </span>
  )
}

const Chevron = () => <ChevronRight size={20} aria-hidden className="shrink-0 text-ink-2" />

/** "Needs you": papers to check, then today's next reminder. One calm line when nothing waits. */
export function HomeNeeds({ memberId, members }: { memberId: string | null; members: Map<string, MemberDto> }) {
  const { t, locale } = useI18n()
  const inbox = useInbox()
  const reminders = useReminders()
  const picked = memberId ? members.get(memberId) : undefined
  const scoped = picked ? new Map([[picked.id, picked]]) : members

  const all = inbox.data?.items ?? []
  const items = memberId ? all.filter((i) => i.memberId === memberId) : all
  const c = memberId
    ? {
        ready: items.filter((i) => i.status === 'needs_review').length,
        processing: items.filter((i) => i.status === 'processing').length,
        failed: items.filter((i) => i.status === 'failed').length,
      }
    : inbox.data?.counts

  const today = reminders.data?.today
  const todays = (reminders.data?.reminders ?? [])
    .filter((r) => scoped.has(r.memberId) && r.active && r.next && dhakaDay(r.next) === today)
    .sort((a, b) => (a.next ?? '').localeCompare(b.next ?? ''))
  const next = todays[0]

  const cards: ReactNode[] = []
  if (c && c.ready + c.processing + c.failed > 0) {
    const lines = [
      c.ready ? t('home.review.ready', { count: c.ready }) : null,
      c.processing ? t('home.review.reading', { count: c.processing }) : null,
      c.failed ? t('home.review.failed', { count: c.failed }) : null,
    ].filter((x): x is string => x !== null)
    cards.push(
      <div key="check" className={CARD}>
        <Chip tone="bg-sun/70 text-on-accent">
          <FileSearch size={20} aria-hidden />
        </Chip>
        <Text title={lines[0]} sub={lines.slice(1).join(' · ') || t('home.tiles.toCheck')} />
        <Link to="/app/review" className={cn(buttonClass(c.ready ? 'cta' : 'secondary', 'sm'), 'shrink-0 px-4')}>
          {t('home.review.open')}
        </Link>
      </div>,
    )
  }
  if (next?.next) {
    const who = members.get(next.memberId)?.name
    cards.push(
      <Link key="today" to="/app/reminders" className={LINK_CARD}>
        <Chip tone="bg-sunken text-ink">
          <Bell size={20} aria-hidden />
        </Chip>
        <Text
          title={`${t('reminders.today')}, ${clockText(new Date(next.next), locale)}`}
          sub={[
            [who, next.title].filter(Boolean).join(' · '),
            todays.length > 1 ? t('home.tiles.moreToday', { count: todays.length - 1 }) : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        />
        <Chevron />
      </Link>,
    )
  }

  const loading = inbox.isPending && reminders.isPending
  return (
    <section aria-labelledby="home-needs" className="space-y-2.5">
      <h2 id="home-needs" className="flex items-center gap-2 font-heading text-md font-semibold">
        {t('home.needs.title')}
        {cards.length ? (
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-ink px-2 text-sm text-bg tabular">
            {formatNumber(cards.length, locale)}
          </span>
        ) : null}
      </h2>
      {loading ? (
        <SkeletonFrame className={CARD}>
          <Skeleton className="size-10 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
        </SkeletonFrame>
      ) : inbox.isError && !cards.length ? (
        <ErrorState message={errorMessage(inbox.error, t)} onRetry={() => void inbox.refetch()} />
      ) : cards.length ? (
        <div className="grid gap-2.5">{cards}</div>
      ) : (
        <div className={CARD} role="status">
          <Chip tone="bg-success-bg text-success-ink">
            <CircleCheck size={20} aria-hidden />
          </Chip>
          <Text title={t('home.needs.none')} sub={t('home.needs.noneBody')} />
        </div>
      )}
    </section>
  )
}

/** Three ways in, as a short list (labels never break mid-word on a 320 px phone). */
export function HomeQuickAdd({ memberId, defaultMemberId }: { memberId: string | null; defaultMemberId: string }) {
  const { t } = useI18n()
  const add = useAddSheet()
  const item =
    'press flex min-h-12 w-full min-w-0 items-center gap-3 px-4 py-2.5 text-left font-medium text-ink transition-colors hover:bg-sunken'
  const icon = 'shrink-0 text-ink-2'
  const entries = [
    {
      key: 'scan',
      icon: <Camera size={20} aria-hidden className={icon} />,
      label: t('home.quick.scan'),
      el: (cls: string, body: ReactNode) => (
        <button type="button" onClick={() => add.open(memberId)} className={cls}>
          {body}
        </button>
      ),
    },
    {
      key: 'pharmacy',
      icon: <ShoppingBag size={20} aria-hidden className={icon} />,
      label: t('home.quick.pharmacy'),
      el: (cls: string, body: ReactNode) => (
        <Link to="/app/add/pharmacy" search={defaultMemberId ? { member: defaultMemberId } : {}} className={cls}>
          {body}
        </Link>
      ),
    },
    {
      key: 'ask',
      icon: <MessageCircleQuestion size={20} aria-hidden className={icon} />,
      label: t('home.quick.ask'),
      el: (cls: string, body: ReactNode) => (
        <Link to="/app/ask" className={cls}>
          {body}
        </Link>
      ),
    },
  ]
  return (
    <section aria-labelledby="home-add" className="space-y-2.5">
      <h2 id="home-add" className="font-heading text-md font-semibold">
        {t('home.tiles.add')}
      </h2>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {entries.map((e) => (
          <li key={e.key} className="min-w-0">
            {e.el(
              item,
              <>
                {e.icon}
                <span className="min-w-0 flex-1">{e.label}</span>
                <Chevron />
              </>,
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** This month's medical spending in one row (opens Spending). Hidden until something was spent. */
export function HomeSpendRow({ memberId }: { memberId: string | null }) {
  const { t, locale } = useI18n()
  const q = useSpending(memberId ? { members: [memberId] } : {})
  if (!q.data || q.data.thisYear === 0) return null
  return (
    <Link to="/app/spending" className={LINK_CARD}>
      <Chip tone="bg-sunken text-ink">
        <Wallet size={20} aria-hidden />
      </Chip>
      <Text
        title={t('home.tiles.spent')}
        sub={t('home.tiles.spentYear', { amount: formatTaka(q.data.thisYear, locale) })}
      />
      <span className="shrink-0 font-heading text-lg font-semibold tracking-tight text-ink tabular">
        {formatTaka(q.data.thisMonth, locale)}
      </span>
      <Chevron />
    </Link>
  )
}
