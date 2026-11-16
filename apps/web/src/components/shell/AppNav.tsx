import { Link, useRouterState } from '@tanstack/react-router'
import { Plus, Settings } from 'lucide-react'
import { Logo } from '~/components/ui/Logo'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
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

/** Bottom nav (< 768 px), navigation rail (768–1023 px), sidebar (≥ 1024 px). */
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

  const sideItem = (
    item: Pick<NavItem, 'to' | 'icon' | 'exact'> & { key: string },
    rail: boolean,
    label = t(`nav.${item.key}`),
  ) => {
    const active = isActive(item) || (item.key === 'family' && underFamilySide())
    const Icon = item.icon
    return (
      <Link
        key={item.key}
        to={item.to}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'press relative flex items-center rounded-2xl transition-colors',
          rail
            ? 'nav-label min-h-16 w-16 flex-col justify-center gap-1 px-1 text-center'
            : 'min-h-12 gap-3 px-2.5 font-medium',
          active ? 'bg-surface text-ink shadow-soft' : 'text-ink-2 hover:bg-surface/70 hover:text-ink',
        )}
      >
        <span
          className={cn(
            'relative inline-flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors',
            active ? 'bg-lilac text-on-accent' : '',
          )}
        >
          <Icon size={22} aria-hidden />
          {item.key === 'home' ? <Badge count={reviewCount} label={badgeLabel} /> : null}
        </span>
        <span className={cn(rail ? 'max-w-full truncate' : 'min-w-0 flex-1 truncate', active && 'font-semibold')}>
          {label}
        </span>
      </Link>
    )
  }

  return (
    <>
      {/* Phone: bottom nav */}
      <nav
        aria-label={t('nav.main')}
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 rounded-t-[24px] border-t border-line/70 bg-surface/92 pb-[env(safe-area-inset-bottom)] shadow-float backdrop-blur-md md:hidden',
          (hidden || phoneHidden) && 'hidden',
        )}
      >
        <div className="mx-auto flex h-16 max-w-xl items-stretch">
          {bottomItem(home)}
          {bottomItem(records)}
          <button
            type="button"
            onClick={onAdd}
            className="press flex min-w-0 flex-1 flex-col items-center justify-end gap-0.5 px-0.5 pb-1.5 text-primary"
          >
            <span className="-mt-6 inline-flex size-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-float ring-4 ring-surface">
              <Plus size={28} aria-hidden strokeWidth={2.25} />
            </span>
            <span className="nav-label max-w-full truncate leading-tight font-medium text-ink-2">{t('nav.add')}</span>
          </button>
          {bottomItem(ask)}
          {bottomItem(family)}
        </div>
      </nav>

      {/* Tablet: rail */}
      <nav
        aria-label={t('nav.main')}
        className={
          hidden
            ? 'hidden'
            : 'fixed inset-y-0 left-0 z-40 hidden w-[80px] flex-col items-center gap-2 overflow-y-auto border-r border-line bg-sunken py-4 md:flex lg:hidden'
        }
      >
        <button
          type="button"
          onClick={onAdd}
          className="press mb-3 inline-flex w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl bg-primary px-1 py-2 text-center text-on-primary shadow-float hover:bg-primary-pressed"
        >
          <Plus size={26} aria-hidden />
          <span className="nav-label leading-tight font-semibold">{t('nav.add')}</span>
        </button>
        {NAV_ITEMS.map((i) => sideItem(i, true))}
        {SIDE_ITEMS.map((i) => sideItem(i, true, t(`nav.${i.key}Short`)))}
        <div className="mt-auto pt-2">{sideItem({ key: 'settings', to: '/app/settings', icon: Settings }, true)}</div>
      </nav>

      {/* Desktop: sidebar */}
      <nav
        aria-label={t('nav.main')}
        className={
          hidden
            ? 'hidden'
            : 'fixed inset-y-0 left-0 z-40 hidden w-64 flex-col gap-1 overflow-y-auto border-r border-line bg-sunken p-4 lg:flex'
        }
      >
        <Link
          to="/app"
          className="mb-4 flex min-h-12 shrink-0 items-center gap-2.5 rounded-full px-2 transition-opacity hover:opacity-80"
        >
          <Logo />
          <span className="font-heading text-xl font-bold text-heading">{t('app.name')}</span>
        </Link>
        <button
          type="button"
          onClick={onAdd}
          className="press mb-4 inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-4 font-semibold text-on-primary shadow-soft hover:bg-primary-pressed hover:shadow-float"
        >
          <Plus size={22} aria-hidden />
          {t('nav.add')}
        </button>
        {NAV_ITEMS.map((i) => sideItem(i, false))}
        {SIDE_ITEMS.map((i) => sideItem(i, false))}
        {sidebarExtra}
        <div className="mt-auto space-y-2 pt-3">
          {sideItem({ key: 'settings', to: '/app/settings', icon: Settings }, false)}
          <SidebarAccount />
        </div>
      </nav>
    </>
  )
}
