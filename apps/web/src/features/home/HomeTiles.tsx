import { formatNumber, formatTaka } from '@jotno/shared/format'
import type { MemberDto } from '@jotno/shared/types/api'
import { Link } from '@tanstack/react-router'
import { Bell, Camera, FileSearch, MessageCircleQuestion, ShoppingBag, Wallet } from 'lucide-react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { useAddSheet } from '~/components/shell/add-sheet-context'
import { buttonClass } from '~/components/ui/Button'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { useInbox } from '~/lib/record-queries'
import { useSpending } from '../health/queries'
import { clockText } from '../reminders/clock-text'
import { dhakaDay, useReminders } from '../reminders/queries'

const TILE = 'animate-enter @container flex min-w-0 flex-col rounded-[22px] p-4 text-on-accent md:p-5'
const BIG = 'mt-2 block font-heading leading-none font-extrabold tracking-tight tabular'
const BIG_SIZE = 'text-[1.75rem] @[11rem]:text-[2.25rem]'

function TileHead({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 text-sm font-bold">
      {icon}
      {children}
    </span>
  )
}

/** "Add something": scan (the main action), a pharmacy medicine, or ask. */
function AddTile({ memberId, defaultMemberId }: { memberId: string | null; defaultMemberId: string }) {
  const { t } = useI18n()
  const add = useAddSheet()
  // phones: two small tiles under the scan button (icon over a label that may take two lines);
  // wider: one row of pills
  const pill =
    'press flex min-h-12 min-w-0 flex-col items-start gap-1.5 rounded-2xl bg-surface p-3 text-left text-sm leading-tight font-semibold text-ink transition-colors hover:bg-surface/80 sm:flex-row sm:items-center sm:gap-2 sm:rounded-full sm:px-4 sm:py-0'
  return (
    <section aria-labelledby="home-add" className={cn(TILE, 'col-span-2 bg-lilac')}>
      <h2 id="home-add" className="text-sm font-bold">
        {t('home.tiles.add')}
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <button
          type="button"
          onClick={() => add.open(memberId)}
          className={cn(buttonClass('primary', 'md'), 'col-span-2 text-sm')}
        >
          <Camera size={18} aria-hidden />
          {t('home.quick.scan')}
        </button>
        <Link to="/app/add/pharmacy" search={defaultMemberId ? { member: defaultMemberId } : {}} className={pill}>
          <ShoppingBag size={18} aria-hidden className="shrink-0" />
          {t('home.quick.pharmacy')}
        </Link>
        <Link to="/app/ask" className={pill}>
          <MessageCircleQuestion size={18} aria-hidden className="shrink-0" />
          {t('home.quick.ask')}
        </Link>
      </div>
    </section>
  )
}

/** Documents Jotno has read and waiting to be checked (or still being read). */
function useCheckTile(memberId: string | null): ReactElement | null {
  const { t, locale } = useI18n()
  const inbox = useInbox()
  const all = inbox.data?.items ?? []
  const items = memberId ? all.filter((i) => i.memberId === memberId) : all
  const c = memberId
    ? {
        ready: items.filter((i) => i.status === 'needs_review').length,
        processing: items.filter((i) => i.status === 'processing').length,
        failed: items.filter((i) => i.status === 'failed').length,
      }
    : inbox.data?.counts
  if (!c || c.ready + c.processing + c.failed === 0) return null
  return (
    <section key="check" aria-labelledby="home-check" className={cn(TILE, 'bg-sun')}>
      <h2 id="home-check">
        <TileHead icon={<FileSearch size={16} aria-hidden />}>{t('home.tiles.toCheck')}</TileHead>
      </h2>
      {c.ready ? (
        <>
          <p className={cn(BIG, BIG_SIZE)}>{formatNumber(c.ready, locale)}</p>
          <p className="mt-1.5 text-sm">{t('home.review.ready', { count: c.ready })}</p>
        </>
      ) : null}
      {c.processing ? <p className="mt-1.5 text-sm">{t('home.review.reading', { count: c.processing })}</p> : null}
      {c.failed ? <p className="mt-1.5 text-sm">{t('home.review.failed', { count: c.failed })}</p> : null}
      <div className="mt-auto pt-4">
        <Link to="/app/review" className={buttonClass(c.ready ? 'primary' : 'secondary', 'sm')}>
          {t('home.review.open')}
        </Link>
      </div>
    </section>
  )
}

/** The next reminder today, and how many more follow it. */
function useTodayTile(members: Map<string, MemberDto>): ReactElement | null {
  const { t, locale } = useI18n()
  const q = useReminders()
  const today = q.data?.today
  const list = (q.data?.reminders ?? [])
    .filter((r) => members.has(r.memberId) && r.active && r.next && dhakaDay(r.next) === today)
    .sort((a, b) => (a.next ?? '').localeCompare(b.next ?? ''))
  const next = list[0]
  if (!next?.next) return null
  const who = members.get(next.memberId)?.name
  return (
    <Link key="today" to="/app/reminders" className={cn(TILE, 'hover-lift bg-lime')}>
      <TileHead icon={<Bell size={16} aria-hidden />}>{t('reminders.today')}</TileHead>
      <span className={cn(BIG, 'text-[1.5rem] @[11rem]:text-[1.875rem]')}>
        {clockText(new Date(next.next), locale)}
      </span>
      <span className="mt-1.5 text-sm break-words">{[who, next.title].filter(Boolean).join(' · ')}</span>
      {list.length > 1 ? (
        <span className="mt-auto pt-3 text-sm font-semibold">
          {t('home.tiles.moreToday', { count: list.length - 1 })}
        </span>
      ) : null}
    </Link>
  )
}

/** This month's medical spending (opens the Spending page). */
function useSpendTile(memberId: string | null): ReactElement | null {
  const { t, locale } = useI18n()
  const q = useSpending(memberId ? { members: [memberId] } : {})
  if (!q.data || q.data.thisYear === 0) return null
  // the last six months as small bars, this month dark (the numbers are on the Spending page)
  const months = q.data.byMonth.slice(-6)
  const max = Math.max(1, ...months.map((m) => m.total))
  return (
    <Link key="spend" to="/app/spending" className={cn(TILE, 'hover-lift bg-peach')}>
      <TileHead icon={<Wallet size={16} aria-hidden />}>{t('home.tiles.spent')}</TileHead>
      <span className="flex flex-col gap-3 @[26rem]:flex-row @[26rem]:items-end @[26rem]:justify-between">
        <span className="block">
          <span className={cn(BIG, BIG_SIZE)}>{formatTaka(q.data.thisMonth, locale)}</span>
          <span className="mt-1.5 block text-sm">
            {t('home.tiles.spentYear', { amount: formatTaka(q.data.thisYear, locale) })}
          </span>
        </span>
        {months.length > 1 ? (
          <span aria-hidden className="flex h-10 items-end gap-1.5">
            {months.map((m, i) => (
              <span
                key={m.month}
                className={cn('w-5 rounded-md', i === months.length - 1 ? 'bg-on-accent' : 'bg-on-accent/20')}
                style={{ height: `${Math.max(8, (m.total / max) * 100)}%` }}
              />
            ))}
          </span>
        ) : null}
      </span>
    </Link>
  )
}

/**
 * Home's tiles (bento): one wide "Add something", then one tile per thing that needs the family
 * today, each answering one question with one big number. Two columns at every width.
 */
export function HomeTiles({
  memberId,
  defaultMemberId,
  members,
}: {
  memberId: string | null
  defaultMemberId: string
  members: Map<string, MemberDto>
}) {
  const { t } = useI18n()
  const picked = memberId ? members.get(memberId) : undefined
  const scoped = picked ? new Map([[picked.id, picked]]) : members
  const tiles = [useCheckTile(memberId), useTodayTile(scoped), useSpendTile(memberId)].filter(
    (x): x is ReactElement => x !== null,
  )
  return (
    <section aria-label={t('home.tiles.title')} className="grid grid-cols-2 gap-3">
      <AddTile memberId={memberId} defaultMemberId={defaultMemberId} />
      {tiles.map((tile, i) => (
        <div
          key={tile.key}
          className={cn('grid min-w-0', tiles.length % 2 === 1 && i === tiles.length - 1 && 'col-span-2')}
          style={{ '--i': i + 1 } as CSSProperties}
        >
          {tile}
        </div>
      ))}
    </section>
  )
}
