import { Link } from '@tanstack/react-router'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { useT } from '~/i18n/context'
import { useFamily, useMe } from '~/lib/queries'

/** Who is signed in, at the foot of the app rail; opens the family's plan. */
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
      title={`${me.data.user.name} · ${plus ? t('shell.planPlus') : t('shell.planFree')}`}
      className="press mt-1 inline-flex size-12 items-center justify-center rounded-full hover:bg-sunken"
    >
      <MemberAvatar name={mine.name} colorIndex={mine.colorIndex} photoUrl={mine.photoUrl} size={40} />
      <span className="sr-only">
        {me.data.user.name} · {plus ? t('shell.planPlus') : t('shell.planFree')}
      </span>
    </Link>
  )
}
