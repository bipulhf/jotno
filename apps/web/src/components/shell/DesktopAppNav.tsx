import { Link, useRouterState } from '@tanstack/react-router'
import { Bell, Plus, Settings, Wallet } from 'lucide-react'
import { Logo } from '~/components/ui/Logo'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { NAV_ITEMS, SIDE_ITEMS } from './nav-items'
import { SidebarAccount } from './SidebarAccount'

/** Laptop sidebar (≥ 1024 px): logo, add, the four places, family tools, then settings and who is signed in. */
export function DesktopAppNav({ onAdd, reviewCount }: { onAdd: () => void; reviewCount: number }) {
  const t = useT()
  const path = useRouterState({ select: (s) => s.location.pathname })
  const main = NAV_ITEMS.map((item) => ({ ...item, label: t(`nav.${item.key}`) }))
  const tools = [
    { key: 'reminders', to: '/app/reminders', icon: Bell, label: t('reminders.title'), exact: false },
    { key: 'spending', to: '/app/spending', icon: Wallet, label: t('health.spend.title'), exact: false },
    ...SIDE_ITEMS.map((item) => ({ ...item, label: t(`nav.${item.key}`), exact: false })),
  ]
  const settings = { key: 'settings', to: '/app/settings', icon: Settings, label: t('nav.settings'), exact: false }
  type Item = (typeof main)[number] | (typeof tools)[number] | typeof settings
  const active = (item: Item) =>
    item.exact ? path === item.to || path === `${item.to}/` : path === item.to || path.startsWith(`${item.to}/`)
  const navItem = (item: Item) => {
    const Icon = item.icon
    const selected = active(item)
    return (
      <li key={item.key}>
        <Link
          to={item.to}
          activeOptions={{ exact: Boolean(item.exact) }}
          aria-current={selected ? 'page' : undefined}
          className={cn(
            'desktop-nav-link press flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors',
            selected
              ? 'is-active bg-surface font-semibold text-ink shadow-[0_1px_2px_rgb(22_21_27/0.08)]'
              : 'text-ink-2 hover:bg-ink/5 hover:text-ink',
          )}
        >
          <Icon size={20} aria-hidden className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          {item.key === 'home' && reviewCount > 0 ? (
            <span className="inline-flex min-w-6 justify-center rounded-full bg-cta px-1.5 text-xs leading-6 font-bold text-on-cta tabular">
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
      className="desktop-app-nav fixed inset-y-0 left-0 z-40 hidden w-60 flex-col bg-sunken px-3 pt-5 pb-3 lg:flex"
    >
      <Link
        to="/app"
        className="flex min-h-11 items-center gap-2.5 self-start rounded-xl px-2 transition-opacity hover:opacity-80"
        aria-label={t('app.name')}
      >
        <Logo size="sm" />
        <span className="font-heading text-xl font-bold tracking-tight text-heading">{t('app.name')}</span>
      </Link>
      <button
        type="button"
        onClick={onAdd}
        className="press mt-5 flex min-h-11 items-center justify-center gap-2 rounded-full bg-cta px-4 text-sm font-semibold text-on-cta transition-colors hover:bg-cta-pressed"
      >
        <Plus size={20} aria-hidden strokeWidth={2.4} />
        {t('shell.addRecord')}
      </button>
      <div className="mt-5 min-h-0 flex-1 space-y-6 overflow-y-auto [scrollbar-width:none]">
        <ul className="space-y-0.5">{main.map(navItem)}</ul>
        <ul className="space-y-0.5">{tools.map(navItem)}</ul>
      </div>
      <ul className="mt-3 space-y-0.5">{navItem(settings)}</ul>
      <SidebarAccount layout="sidebar" />
    </nav>
  )
}
