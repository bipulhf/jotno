import { DropdownMenu } from 'radix-ui'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { useFamily, useMe } from '~/lib/queries'
import { useAccountMenuItems } from './account-menu'

/** Who is signed in, at the foot of the rail or sidebar; opens the account menu (settings, language, log out). */
export function SidebarAccount({ layout = 'rail' }: { layout?: 'rail' | 'sidebar' }) {
  const t = useT()
  const me = useMe()
  const family = useFamily()
  const items = useAccountMenuItems()
  const mine = family.data?.members.find((m) => m.id === me.data?.memberId)
  if (!me.data || !mine) return null
  const plan = me.data.family.planCode !== 'free' ? t('shell.planPlus') : t('shell.planFree')
  const familyName = family.data?.name ?? ''
  const sidebar = layout === 'sidebar'
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={sidebar ? undefined : t('home.accountMenu')}
          title={`${me.data.user.name} · ${familyName} · ${plan}`}
          className={cn(
            'press inline-flex items-center transition-colors hover:bg-ink/5 data-[state=open]:bg-ink/5',
            sidebar ? 'mt-1 min-h-14 w-full gap-3 rounded-xl px-2 text-left' : 'size-12 justify-center rounded-full',
          )}
        >
          <MemberAvatar name={mine.name} colorIndex={mine.colorIndex} photoUrl={mine.photoUrl} size={40} />
          {sidebar ? (
            <span className="min-w-0 flex-1 text-sm leading-tight">
              {/* the name comes from what is shown, so it matches for voice control (WCAG 2.5.3) */}
              <span className="sr-only">{t('home.accountMenu')}: </span>
              <span className="block truncate font-semibold text-ink">{me.data.user.name}</span>
              <span className="block truncate text-xs text-ink-2">
                {familyName} · {plan}
              </span>
            </span>
          ) : null}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side={sidebar ? 'top' : 'right'}
          align={sidebar ? 'start' : 'end'}
          sideOffset={6}
          className="z-50 min-w-56 rounded-card border border-line bg-surface p-1 shadow-float"
        >
          {items.map((it) => (
            <DropdownMenu.Item
              key={it.key}
              onSelect={it.onSelect}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-input px-3 text-ink outline-none data-[highlighted]:bg-sunken"
            >
              {it.icon}
              {it.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
