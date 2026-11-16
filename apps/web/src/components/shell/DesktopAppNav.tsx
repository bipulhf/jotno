import { Link, useRouterState } from '@tanstack/react-router'
import { Bell, ChevronDown, Plus, Settings, ShieldCheck, Users, Wallet } from 'lucide-react'
import { Logo } from '~/components/ui/Logo'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { useFamily } from '~/lib/queries'
import { NAV_ITEMS, SIDE_ITEMS } from './nav-items'
import { SidebarAccount } from './SidebarAccount'

/** Full desktop navigation. Phone tabs and the tablet rail keep their existing components. */
export function DesktopAppNav({ onAdd, reviewCount }: { onAdd: () => void; reviewCount: number }) {
  const t = useT()
  const family = useFamily()
  const path = useRouterState({ select: (s) => s.location.pathname })
  const items = [
    ...NAV_ITEMS.map((item) => ({ ...item, label: t(`nav.${item.key}`) })),
    { key: 'reminders', to: '/app/reminders', icon: Bell, label: t('reminders.title'), exact: false },
    { key: 'spending', to: '/app/spending', icon: Wallet, label: t('health.spend.title'), exact: false },
    ...SIDE_ITEMS.map((item) => ({ ...item, label: t(`nav.${item.key}`), exact: false })),
    { key: 'settings', to: '/app/settings', icon: Settings, label: t('nav.settings'), exact: false },
  ]
  const active = (item: (typeof items)[number]) =>
    item.exact ? path === item.to || path === `${item.to}/` : path === item.to || path.startsWith(`${item.to}/`)
  const navItem = (item: (typeof items)[number]) => {
    const Icon = item.icon
    const selected = active(item)
    return (
      <li key={item.key}>
        <Link
          to={item.to}
          activeOptions={{ exact: Boolean(item.exact) }}
          aria-current={selected ? 'page' : undefined}
          className={cn('desktop-nav-link', selected && 'is-active')}
        >
          <Icon size={21} aria-hidden />
          <span className="min-w-0 flex-1">{item.label}</span>
          {item.key === 'home' && reviewCount > 0 ? (
            <span className="rounded-full bg-sun px-2 py-0.5 text-xs font-semibold text-on-accent">
              <span aria-hidden>{reviewCount > 9 ? '9+' : reviewCount}</span>
              <span className="sr-only">{t('nav.toReviewBadge', { count: reviewCount })}</span>
            </span>
          ) : null}
        </Link>
      </li>
    )
  }
  return (
    <nav
      aria-label={t('nav.main')}
      className="desktop-app-nav fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line bg-sunken px-4 py-6 lg:flex"
    >
      <Link to="/app" className="mb-7 flex min-h-11 items-center gap-3 px-3" aria-label={t('app.name')}>
        <Logo />
        <span className="font-heading text-[2rem] font-bold tracking-tight text-heading">{t('app.name')}</span>
      </Link>
      <Link
        to="/app/family"
        className="mb-5 flex min-h-16 items-center gap-2.5 rounded-2xl border border-line bg-surface px-3 py-2.5"
      >
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-tint text-violet">
          <Users size={19} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{family.data?.name ?? t('nav.family')}</span>
          <span className="block text-xs text-ink-2">{t('shell.workspace')}</span>
        </span>
        <ChevronDown size={16} aria-hidden className="shrink-0 text-ink-2" />
      </Link>
      <button
        type="button"
        onClick={onAdd}
        className="ui-button press mb-6 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-cta px-3 font-semibold text-on-cta hover:bg-cta-pressed"
      >
        <Plus size={22} aria-hidden />
        {t('shell.addRecord')}
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ul className="space-y-1">{items.slice(0, 4).map(navItem)}</ul>
        <p className="mt-7 mb-3 px-3 text-xs font-medium text-ink-2">{t('shell.careTools')}</p>
        <ul className="space-y-1">{items.slice(4, -1).map(navItem)}</ul>
      </div>
      <div className="mt-5 space-y-3">
        <p className="flex items-center gap-2.5 px-3 text-xs leading-relaxed text-ink-2">
          <ShieldCheck size={19} aria-hidden className="shrink-0" />
          {t('shell.privacy')}
        </p>
        <ul>{navItem(items[items.length - 1]!)}</ul>
        <div className="border-t border-line pt-3">
          <SidebarAccount layout="sidebar" />
        </div>
      </div>
    </nav>
  )
}
