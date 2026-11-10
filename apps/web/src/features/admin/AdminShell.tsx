import type { AdminDashboardDto } from '@jotno/shared/types/admin'
import { QueryClientProvider } from '@tanstack/react-query'
import { Link, Outlet, useRouterState } from '@tanstack/react-router'
import {
  ArrowLeft,
  Banknote,
  BarChart3,
  Bot,
  FlaskConical,
  LayoutDashboard,
  ListChecks,
  Pill,
  Settings2,
  Syringe,
  UserRound,
  Users,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { getQueryClient } from '~/lib/query-client'
import { useAdmin } from './queries'

const NAV = [
  { to: '/admin', key: 'dashboard', icon: LayoutDashboard, exact: true },
  { to: '/admin/analytics', key: 'analytics', icon: BarChart3 },
  { to: '/admin/users', key: 'users', icon: UserRound },
  { to: '/admin/families', key: 'families', icon: Users },
  { to: '/admin/payments', key: 'payments', icon: Banknote },
  { to: '/admin/plans', key: 'plans', icon: Settings2 },
  { to: '/admin/drugs', key: 'drugs', icon: Pill },
  { to: '/admin/lab-tests', key: 'labTests', icon: FlaskConical },
  { to: '/admin/vaccines', key: 'vaccines', icon: Syringe },
  { to: '/admin/ai-usage', key: 'ai', icon: Bot },
  { to: '/admin/jobs', key: 'jobs', icon: ListChecks },
] as const

function AdminNav() {
  const { t } = useI18n()
  const path = useRouterState({ select: (s) => s.location.pathname })
  const dash = useAdmin<AdminDashboardDto>('/dashboard')
  const pending = dash.data?.pendingPayments ?? 0
  const active = (to: string, exact?: boolean) => (exact ? path === to || path === `${to}/` : path.startsWith(to))
  const ref = useRef<HTMLUListElement>(null)
  // phones: the current section is scrolled into view in the tab row (again on every route change)
  // biome-ignore lint/correctness/useExhaustiveDependencies: path is the trigger, not a value read inside
  useEffect(() => {
    const center = () => {
      const ul = ref.current
      const el = ul?.querySelector<HTMLElement>('[aria-current="page"]')?.parentElement
      if (!ul || !el || ul.scrollWidth <= ul.clientWidth) return
      ul.scrollLeft = el.offsetLeft - (ul.clientWidth - el.offsetWidth) / 2
    }
    center()
    const id = requestAnimationFrame(center)
    return () => cancelAnimationFrame(id)
  }, [path])
  return (
    <nav aria-label={t('admin.navLabel')} className="relative">
      <ul
        ref={ref}
        className="relative -mx-4 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-col md:px-0"
      >
        {NAV.map((n) => {
          const on = active(n.to, 'exact' in n ? n.exact : false)
          const Icon = n.icon
          return (
            <li key={n.to} className="shrink-0">
              <Link
                to={n.to}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'press flex min-h-11 items-center gap-2 rounded-input px-3 text-sm font-medium whitespace-nowrap',
                  on ? 'bg-primary text-on-primary' : 'text-ink-2 hover:bg-sunken',
                )}
              >
                <Icon size={18} aria-hidden />
                <span className="flex-1">{t(`admin.nav.${n.key}`)}</span>
                {n.key === 'payments' && pending > 0 ? (
                  <span
                    className={cn(
                      'rounded-full px-1.5 text-xs font-bold tabular',
                      on ? 'bg-on-primary text-primary' : 'bg-high text-surface',
                    )}
                  >
                    {pending}
                  </span>
                ) : null}
              </Link>
            </li>
          )
        })}
      </ul>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 -right-4 w-8 bg-gradient-to-l from-surface to-transparent md:hidden"
      />
    </nav>
  )
}

/** Platform admin frame (02 §6.17): desktop-first left nav; on phones a scrolling tab row. */
export function AdminShell() {
  const { t } = useI18n()
  return (
    <QueryClientProvider client={getQueryClient()}>
      <div className="min-h-dvh bg-bg">
        <header className="pt-safe sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2">
            <img src="/icons/logo-96.webp" alt="" width={26} height={32} className="h-8 w-auto" />
            <p className="flex-1 font-heading text-md font-semibold">{t('admin.title')}</p>
            <Link
              to="/app"
              className="press inline-flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-primary"
            >
              <ArrowLeft size={18} aria-hidden />
              {t('admin.backToApp')}
            </Link>
          </div>
          <div className="mx-auto max-w-7xl px-4 pb-2 md:hidden">
            <AdminNav />
          </div>
        </header>
        <div className="mx-auto flex max-w-7xl gap-6 px-4 py-4">
          <aside className="hidden w-52 shrink-0 md:block">
            <AdminNav />
          </aside>
          <main id="main" className="min-w-0 flex-1 space-y-4">
            <Outlet />
          </main>
        </div>
      </div>
    </QueryClientProvider>
  )
}

/** Page title + optional right-side action, used on every admin screen. */
export function AdminHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="font-heading text-xl font-semibold">{title}</h1>
      {action}
    </div>
  )
}
