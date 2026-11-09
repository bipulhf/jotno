import { Link, useRouterState } from '@tanstack/react-router'
import { Plus, Settings } from 'lucide-react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { NAV_ITEMS, type NavItem } from './nav-items'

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

export type AppNavProps = { onAdd: () => void; reviewCount?: number; hidden?: boolean; sidebarExtra?: React.ReactNode }

/** Bottom nav (< 768 px), navigation rail (768–1023 px), sidebar (≥ 1024 px). */
export function AppNav({ onAdd, reviewCount = 0, hidden = false, sidebarExtra }: AppNavProps) {
  const t = useT()
  const isActive = useIsActive()
  const [home, records, ask, family] = NAV_ITEMS as [NavItem, NavItem, NavItem, NavItem]
  const badgeLabel = t('nav.toReviewBadge', { count: reviewCount })
  // Family-wide pages reached from the Family tab keep it highlighted.
  const underFamily = () =>
    isActive({ to: '/app/spending' }) || isActive({ to: '/app/directory' }) || isActive({ to: '/app/reminders' })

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
          'press relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 pt-1',
          active ? 'text-primary' : 'text-ink-2',
        )}
      >
        <span
          aria-hidden
          className={cn('absolute top-0 h-[3px] w-10 rounded-b-full', active ? 'bg-primary' : 'bg-transparent')}
        />
        <span className="relative">
          <Icon size={24} aria-hidden />
          {item.key === 'home' ? <Badge count={reviewCount} label={badgeLabel} /> : null}
        </span>
        <span className={cn('nav-label leading-tight', active && 'font-semibold')}>{t(`nav.${item.key}`)}</span>
      </Link>
    )
  }

  const sideItem = (
    item: Pick<NavItem, 'to' | 'icon' | 'exact'> & { key: string },
    rail: boolean,
    label = t(`nav.${item.key}`),
  ) => {
    const active = isActive(item) || (item.key === 'family' && underFamily())
    const Icon = item.icon
    return (
      <Link
        key={item.key}
        to={item.to}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'press relative flex items-center rounded-card',
          rail
            ? 'min-h-16 w-16 nav-label flex-col justify-center gap-1 text-center'
            : 'min-h-12 gap-3 px-3 font-medium',
          active ? 'bg-tint text-primary' : 'text-ink-2 hover:bg-sunken',
        )}
      >
        <span className="relative">
          <Icon size={24} aria-hidden />
          {item.key === 'home' ? <Badge count={reviewCount} label={badgeLabel} /> : null}
        </span>
        <span className={cn(active && 'font-semibold')}>{label}</span>
      </Link>
    )
  }

  return (
    <>
      {/* Phone: bottom nav */}
      <nav
        aria-label={t('nav.main')}
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-float md:hidden',
          hidden && 'hidden',
        )}
      >
        <div className="mx-auto flex h-16 max-w-xl items-stretch">
          {bottomItem(home)}
          {bottomItem(records)}
          <button
            type="button"
            onClick={onAdd}
            className="press flex flex-1 flex-col items-center justify-end gap-0.5 pb-1.5 text-primary"
          >
            <span className="-mt-6 inline-flex size-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-float ring-4 ring-surface">
              <Plus size={28} aria-hidden strokeWidth={2.25} />
            </span>
            <span className="nav-label leading-tight text-ink-2">{t('nav.add')}</span>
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
            : 'fixed inset-y-0 left-0 z-40 hidden w-[72px] flex-col items-center gap-2 border-r border-line bg-surface py-4 md:flex lg:hidden'
        }
      >
        <button
          type="button"
          onClick={onAdd}
          className="press mb-4 inline-flex w-16 flex-col items-center justify-center gap-1 rounded-card bg-primary py-2 text-on-primary shadow-float"
        >
          <Plus size={26} aria-hidden />
          <span className="nav-label font-semibold leading-tight">{t('nav.add')}</span>
        </button>
        {NAV_ITEMS.map((i) => sideItem(i, true))}
        <div className="mt-auto">{sideItem({ key: 'settings', to: '/app/settings', icon: Settings }, true)}</div>
      </nav>

      {/* Desktop: sidebar */}
      <nav
        aria-label={t('nav.main')}
        className={
          hidden
            ? 'hidden'
            : 'fixed inset-y-0 left-0 z-40 hidden w-60 flex-col gap-1 border-r border-line bg-surface p-4 lg:flex'
        }
      >
        <Link to="/app" className="mb-4 flex items-center gap-2 px-2">
          <img src="/icons/logo-96.webp" alt="" width={32} height={38} className="h-9 w-auto" />
          <span className="font-heading text-xl font-semibold text-heading">{t('app.name')}</span>
        </Link>
        <button
          type="button"
          onClick={onAdd}
          className="press mb-3 inline-flex min-h-12 items-center justify-center gap-2 rounded-input bg-primary px-4 font-semibold text-on-primary"
        >
          <Plus size={22} aria-hidden />
          {t('nav.add')}
        </button>
        {NAV_ITEMS.map((i) => sideItem(i, false))}
        {sidebarExtra}
        <div className="mt-auto">
          <Link
            to="/app/settings"
            className={cn(
              'press flex min-h-12 items-center gap-3 rounded-card px-3 font-medium',
              isActive({ to: '/app/settings' }) ? 'bg-tint text-primary' : 'text-ink-2 hover:bg-sunken',
            )}
          >
            <Settings size={24} aria-hidden />
            {t('nav.settings')}
          </Link>
        </div>
      </nav>
    </>
  )
}
