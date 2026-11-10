import { Link } from '@tanstack/react-router'
import { useI18n } from '~/i18n/context'
import { useFamily } from '~/lib/queries'
import { useReminders } from './queries'
import { ReminderRow } from './ReminderRow'

/** Member Overview: the next reminders for this member (02 §6.9). */
export function MemberReminders({ memberId }: { memberId: string }) {
  const { t } = useI18n()
  const q = useReminders()
  const family = useFamily()
  const list = (q.data?.reminders ?? [])
    .filter((r) => r.memberId === memberId && r.active && r.next)
    .sort((a, b) => (a.next ?? '').localeCompare(b.next ?? ''))
    .slice(0, 3)
  if (!list.length) return null
  const m = family.data?.members.find((x) => x.id === memberId)
  return (
    <section aria-labelledby="mem-rem" className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 id="mem-rem" className="text-md font-semibold">
          {t('reminders.upcomingFor')}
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
          <ReminderRow key={r.id} reminder={r} member={m} showRecipients={false} />
        ))}
      </ul>
    </section>
  )
}
