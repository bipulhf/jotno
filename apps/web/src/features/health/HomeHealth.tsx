import { localizeDigits } from '@jotno/shared/digits'
import { formatDate, formatTaka } from '@jotno/shared/format'
import type { MemberDto } from '@jotno/shared/types/api'
import { Link } from '@tanstack/react-router'
import { CalendarClock, ChevronRight, Syringe, Wallet } from 'lucide-react'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { useI18n } from '~/i18n/context'
import { dhakaDay, useReminders } from '../reminders/queries'
import { ReminderRow } from '../reminders/ReminderRow'
import { useComingUp, useMedicines, useSpending } from './queries'

function CurrentMeds({ member }: { member: MemberDto }) {
  const { t, locale } = useI18n()
  const q = useMedicines(member.id)
  const list = q.data?.current ?? []
  if (!list.length) return null
  return (
    <section aria-labelledby="home-meds" className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 id="home-meds" className="text-md font-semibold">
          {t('health.home.currentMeds', { name: member.name })}
        </h2>
        <Link
          to="/app/family/$memberId"
          params={{ memberId: member.id }}
          search={{ tab: 'medicines' }}
          className="press inline-flex min-h-11 items-center px-2 text-sm font-semibold text-primary"
        >
          {t('health.seeAll')}
        </Link>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {list.slice(0, 4).map((m) => (
          <li key={m.id} className="px-4 py-3">
            <p className="font-semibold">{m.name}</p>
            <p className="text-sm text-ink-2">
              {[
                m.dosePattern ? localizeDigits(m.dosePattern, locale) : null,
                m.timing !== 'none' ? t(`records.timing.${m.timing}`) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ComingUp({ members }: { members: Map<string, MemberDto> }) {
  const { t, locale } = useI18n()
  const q = useComingUp()
  const items = (q.data?.items ?? []).filter((i) => members.has(i.memberId))
  if (!items.length) return null
  return (
    <section aria-labelledby="home-coming" className="space-y-2">
      <h2 id="home-coming" className="text-md font-semibold">
        {t('health.home.comingUp')}
      </h2>
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {items.slice(0, 5).map((i) => {
          const m = members.get(i.memberId)
          const text =
            i.kind === 'vaccine'
              ? `${locale === 'bn' ? i.label.bn : i.label.en}${i.status === 'overdue' ? ` · ${t('health.vax.status.overdue')}` : ''}`
              : i.text || t('health.home.followUp')
          const body = (
            <>
              {i.kind === 'vaccine' ? (
                <Syringe size={20} aria-hidden className="shrink-0 text-primary" />
              ) : (
                <CalendarClock size={20} aria-hidden className="shrink-0 text-primary" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{text}</span>
                <span className="block text-sm text-ink-2">{formatDate(i.date, locale)}</span>
              </span>
              {m ? <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl} size={32} /> : null}
            </>
          )
          return (
            <li key={`${i.kind}-${i.memberId}-${i.date}-${text}`}>
              {i.kind === 'vaccine' ? (
                <Link
                  to="/app/family/$memberId"
                  params={{ memberId: i.memberId }}
                  search={{ tab: 'vaccines' }}
                  className="press flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-sunken"
                >
                  {body}
                </Link>
              ) : (
                <Link
                  to="/app/records/$recordId"
                  params={{ recordId: i.recordId }}
                  className="press flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-sunken"
                >
                  {body}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** "Spent this month" link card (01 §7.3: the Spending page opens from Home and Family). */
export function SpendingCard({ memberId }: { memberId?: string | null }) {
  const { t, locale } = useI18n()
  const q = useSpending(memberId ? { members: [memberId] } : {})
  if (!q.data || q.data.thisYear === 0) return null
  return (
    <Link
      to="/app/spending"
      className="press hover-lift flex min-h-16 items-center gap-3 rounded-card border border-line bg-surface px-4 py-3"
    >
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-lime text-on-accent">
        <Wallet size={20} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{t('health.spend.title')}</span>
        <span className="block text-sm text-ink-2">
          {t('health.family.thisMonth', { amount: formatTaka(q.data.thisMonth, locale) })}
        </span>
      </span>
      <ChevronRight size={20} aria-hidden className="shrink-0 text-ink-3" />
    </Link>
  )
}

/** Today's next three reminders (02 §6.2 item 5). */
function TodayReminders({ members }: { members: Map<string, MemberDto> }) {
  const { t } = useI18n()
  const q = useReminders()
  const today = q.data?.today
  const list = (q.data?.reminders ?? [])
    .filter((r) => members.has(r.memberId) && r.active && r.next && dhakaDay(r.next) === today)
    .slice(0, 3)
  if (!list.length) return null
  return (
    <section aria-labelledby="home-today" className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 id="home-today" className="text-md font-semibold">
          {t('reminders.today')}
        </h2>
        <Link
          to="/app/reminders"
          className="press inline-flex min-h-11 items-center px-2 text-sm font-semibold text-primary"
        >
          {t('reminders.seeAll')}
        </Link>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {list.map((r) => (
          <ReminderRow key={r.id} reminder={r} member={members.get(r.memberId)} showRecipients={false} />
        ))}
      </ul>
    </section>
  )
}

/** Home (02 §6.2 item 6): today's reminders, current medicines (when one member is picked), and coming up. */
export function HomeHealth({
  member,
  members,
  includeSpending = true,
}: {
  member: string | null
  members: Map<string, MemberDto>
  includeSpending?: boolean
}) {
  const m = member ? members.get(member) : undefined
  const scopedMembers = m ? new Map([[m.id, m]]) : members
  return (
    <>
      <TodayReminders members={scopedMembers} />
      {m ? <CurrentMeds member={m} /> : null}
      <ComingUp members={scopedMembers} />
      {includeSpending && !m ? <SpendingCard /> : null}
    </>
  )
}
