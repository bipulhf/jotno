import { Link, useRouterState } from '@tanstack/react-router'
import { Plus, Settings } from 'lucide-react'
import { Logo } from '~/components/ui/Logo'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { DesktopAppNav } from './DesktopAppNav'
import { NAV_ITEMS, type NavItem, SIDE_ITEMS } from './nav-items'
import { SidebarAccount } from './SidebarAccount'

function useIsActive() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  return (item: Pick<NavItem, 'to' | 'exact'>) =>
    item.exact
      ? pathname === item.to || pathname === `${item.to}/`
      : pathname === item.to || pathname.startsWith(`${item.to}/`)
}

function Badge({ count, label }: { count: number; label: string }) {
  if (count <= 0) return null
  return (
    <span className="absolute -top-1 -right-2 inline-flex min-w-5 items-center justify-center rounded-full bg-high px-1 text-[0.8125rem] font-bold text-surface tabular">
      <span aria-hidden>{count > 9 ? '9+' : count}</span>
      <span className="sr-only">{label}</span>
    </span>
  )
}

export type AppNavProps = {
  onAdd: () => void
  reviewCount?: number
  /** No navigation at all (immersive screens). */
  hidden?: boolean
  /** Only the phone's bottom bar steps aside (forms, the on-screen keyboard). */
  phoneHidden?: boolean
  sidebarExtra?: React.ReactNode
}

/** Bottom tab bar with a marigold add button (< 768 px); an app rail from 768 px up. */
export function AppNav({ onAdd, reviewCount = 0, hidden = false, phoneHidden = false, sidebarExtra }: AppNavProps) {
  const t = useT()
  const isActive = useIsActive()
  const [home, records, ask, family] = NAV_ITEMS as [NavItem, NavItem, NavItem, NavItem]
  const badgeLabel = t('nav.toReviewBadge', { count: reviewCount })
  // Family-wide pages reached from the Family tab keep it highlighted.
  const underFamily = () =>
    isActive({ to: '/app/spending' }) || isActive({ to: '/app/directory' }) || isActive({ to: '/app/reminders' })
  // with Doctors & hospitals in the rail/sidebar, only spending and reminders stay under Family there
  const underFamilySide = () => isActive({ to: '/app/spending' }) || isActive({ to: '/app/reminders' })

  const bottomItem = (item: NavItem) => {
    // Settings lives under Family on phones, so Family stays highlighted there.
    const active = isActive(item) || (item.key === 'family' && (isActive({ to: '/app/settings' }) || underFamily()))
    const Icon = item.icon
    return (
      <Link
        key={item.key}
        to={item.to}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'press relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 pt-1 transition-colors',
          active ? 'text-ink' : 'text-ink-2 hover:text-ink',
        )}
      >
        <span
          className={cn(
            'relative inline-flex h-8 w-12 max-w-full items-center justify-center rounded-full transition-colors duration-300 sm:w-14',
            active ? 'bg-lilac text-on-accent' : 'bg-transparent',
          )}
        >
          <Icon size={21} aria-hidden />
          {item.key === 'home' ? <Badge count={reviewCount} label={badgeLabel} /> : null}
        </span>
        <span className={cn('nav-label max-w-full truncate leading-tight', active && 'font-semibold')}>
          {t(`nav.${item.key}`)}
        </span>
      </Link>
    )
  }

  const railItem = (item: Pick<NavItem, 'to' | 'icon' | 'exact'> & { key: string }, short?: string) => {
    const active = isActive(item) || (item.key === 'family' && underFamilySide())
    const Icon = item.icon
    const label = t(`nav.${item.key}`)
    return (
      <Link
        key={item.key}
        to={item.to}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'group press nav-label flex min-h-16 w-[76px] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1 text-center leading-tight transition-colors',
          active ? 'font-semibold text-ink' : 'text-ink-2 hover:text-ink',
        )}
      >
        <span
          className={cn(
            'relative inline-flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-300',
            active ? 'bg-tint text-primary' : 'group-hover:bg-sunken',
          )}
        >
          <Icon size={21} aria-hidden />
          {item.key === 'home' ? <Badge count={reviewCount} label={badgeLabel} /> : null}
        </span>
        {short ? (
          <>
            <span className="max-w-full truncate lg:hidden">{short}</span>
            <span className="hidden max-w-full lg:line-clamp-2">{label}</span>
          </>
        ) : (
          <span className="max-w-full lg:line-clamp-2 max-lg:truncate">{label}</span>
        )}
      </Link>
    )
  }

  return (
    <>
      {/* Phone: bottom nav */}
      <nav
        aria-label={t('nav.main')}
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden',
          (hidden || phoneHidden) && 'hidden',
        )}
      >
        <div className="mx-auto flex h-16 max-w-xl items-stretch">
          {bottomItem(home)}
          {bottomItem(records)}
          <div className="flex min-w-0 flex-1 items-center justify-center">
            <button
              type="button"
              onClick={onAdd}
              aria-label={t('nav.add')}
              className="press inline-flex size-[52px] items-center justify-center rounded-[18px] bg-cta text-on-cta shadow-[0_10px_22px_-10px_rgb(160_110_0/0.7)] hover:bg-cta-pressed"
            >
              <Plus size={28} aria-hidden strokeWidth={2.4} />
            </button>
          </div>
          {bottomItem(ask)}
          {bottomItem(family)}
        </div>
      </nav>

      {/* Tablet and laptop: one app rail, the add button on top */}
      <nav
        aria-label={t('nav.main')}
        className={
          hidden
            ? 'hidden'
            : 'fixed inset-y-0 left-0 z-40 hidden w-[88px] flex-col items-center gap-1 overflow-y-auto bg-surface py-3 [scrollbar-width:none] md:flex lg:hidden'
        }
      >
        <Link
          to="/app"
          aria-label={t('app.name')}
          className="mb-1 hidden size-12 shrink-0 items-center justify-center rounded-2xl transition-opacity hover:opacity-80 lg:inline-flex"
        >
          <Logo size="sm" />
        </Link>
        <button
          type="button"
          onClick={onAdd}
          className="press nav-label mb-3 inline-flex w-[76px] shrink-0 flex-col items-center gap-1 font-semibold text-ink"
        >
          <span className="inline-flex size-[52px] items-center justify-center rounded-[18px] bg-cta text-on-cta shadow-[0_10px_22px_-12px_rgb(160_110_0/0.7)] hover:bg-cta-pressed">
            <Plus size={26} aria-hidden strokeWidth={2.4} />
          </span>
          {t('nav.add')}
        </button>
        {NAV_ITEMS.map((i) => railItem(i))}
        {SIDE_ITEMS.map((i) => railItem(i, t(`nav.${i.key}Short`)))}
        {sidebarExtra}
        <div className="mt-auto flex flex-col items-center gap-1 pt-2">
          {railItem({ key: 'settings', to: '/app/settings', icon: Settings })}
          <SidebarAccount />
        </div>
      </nav>
      {hidden ? null : <DesktopAppNav onAdd={onAdd} reviewCount={reviewCount} />}
    </>
  )
}
