import { Link } from '@tanstack/react-router'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { useFamily, useMe } from '~/lib/queries'

/** Who is signed in, at the foot of the app rail; opens the family's plan. */
export function SidebarAccount({ layout = 'rail' }: { layout?: 'rail' | 'sidebar' }) {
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
      className={cn(
        'press mt-1 inline-flex items-center hover:bg-sunken',
        layout === 'sidebar'
          ? 'min-h-14 w-full gap-3 rounded-xl px-2 text-left'
          : 'size-12 justify-center rounded-full',
      )}
    >
      <MemberAvatar name={mine.name} colorIndex={mine.colorIndex} photoUrl={mine.photoUrl} size={40} />
      <span className={layout === 'sidebar' ? 'min-w-0 flex-1 text-sm' : 'sr-only'}>
        {layout === 'sidebar' ? (
          <>
            <span className="block truncate font-semibold">{me.data.user.name}</span>
            <span className="block text-xs text-ink-2">{plus ? t('shell.planPlus') : t('shell.planFree')}</span>
          </>
        ) : (
          <>
            {me.data.user.name} · {plus ? t('shell.planPlus') : t('shell.planFree')}
          </>
        )}
      </span>
    </Link>
  )
}
