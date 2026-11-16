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

const CARD = 'flex min-w-0 items-center gap-3.5 rounded-[20px] bg-surface p-4 shadow-soft/40'
const LINK_CARD = cn(CARD, 'press transition-colors hover:bg-sunken/60')

function Chip({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className={cn('inline-flex size-11 shrink-0 items-center justify-center rounded-[14px]', tone)}>
      {children}
    </span>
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
        <Chip tone="bg-sun text-on-accent">
          <FileSearch size={22} aria-hidden />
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
        <Chip tone="bg-lime text-on-accent">
          <Bell size={22} aria-hidden />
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
      <h2 id="home-needs" className="flex items-center gap-2 font-heading text-md font-bold lg:text-lg">
        {t('home.needs.title')}
        {cards.length ? (
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-ink px-2 text-sm text-bg tabular">
            {formatNumber(cards.length, locale)}
          </span>
        ) : null}
      </h2>
      {loading ? (
        <SkeletonFrame className={CARD}>
          <Skeleton className="size-11 rounded-[14px]" />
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
            <CircleCheck size={22} aria-hidden />
          </Chip>
          <Text title={t('home.needs.none')} sub={t('home.needs.noneBody')} />
        </div>
      )}
    </section>
  )
}

/** Three ways in, as tiles: scan a paper, add a pharmacy medicine, ask. */
export function HomeQuickAdd({ memberId, defaultMemberId }: { memberId: string | null; defaultMemberId: string }) {
  const { t } = useI18n()
  const add = useAddSheet()
  const tile =
    'press flex min-h-[104px] min-w-0 flex-col items-start justify-between gap-2.5 rounded-[18px] bg-surface p-3.5 text-left text-sm leading-tight font-semibold text-ink shadow-soft/40 transition-colors hover:bg-sunken/60'
  const icon = 'inline-flex size-10 items-center justify-center rounded-xl bg-tint text-primary'
  return (
    <section aria-labelledby="home-add" className="space-y-2.5">
      <h2 id="home-add" className="font-heading text-md font-bold lg:text-lg">
        {t('home.tiles.add')}
      </h2>
      <div className="grid grid-cols-3 gap-2.5">
        <button type="button" onClick={() => add.open(memberId)} className={tile}>
          <span className={icon}>
            <Camera size={20} aria-hidden />
          </span>
          {t('home.quick.scan')}
        </button>
        <Link to="/app/add/pharmacy" search={defaultMemberId ? { member: defaultMemberId } : {}} className={tile}>
          <span className={icon}>
            <ShoppingBag size={20} aria-hidden />
          </span>
          {t('home.quick.pharmacy')}
        </Link>
        <Link to="/app/ask" className={tile}>
          <span className={icon}>
            <MessageCircleQuestion size={20} aria-hidden />
          </span>
          {t('home.quick.ask')}
        </Link>
      </div>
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
      <Chip tone="bg-peach text-on-accent">
        <Wallet size={22} aria-hidden />
      </Chip>
      <Text
        title={t('home.tiles.spent')}
        sub={t('home.tiles.spentYear', { amount: formatTaka(q.data.thisYear, locale) })}
      />
      <span className="shrink-0 font-heading text-lg font-extrabold text-ink tabular">
        {formatTaka(q.data.thisMonth, locale)}
      </span>
      <Chevron />
    </Link>
  )
}
