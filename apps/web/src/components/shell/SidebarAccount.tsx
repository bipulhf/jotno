import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { useT } from '~/i18n/context'
import { useFamily, useMe } from '~/lib/queries'

/** Who is signed in and which plan the family is on, at the foot of the laptop sidebar. */
export function SidebarAccount() {
  const t = useT()
  const me = useMe()
  const family = useFamily()
  const mine = family.data?.members.find((m) => m.id === me.data?.memberId)
  if (!me.data || !mine) return null
  const plus = me.data.family.planCode !== 'free'
  return (
    <Link
      to="/app/settings/plan"
      className="hover-lift flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5"
    >
      <MemberAvatar name={mine.name} colorIndex={mine.colorIndex} photoUrl={mine.photoUrl} size={40} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink">{me.data.user.name}</span>
        <span className="block truncate text-xs text-ink-2">{plus ? t('shell.planPlus') : t('shell.planFree')}</span>
      </span>
      <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-3" />
    </Link>
  )
}
