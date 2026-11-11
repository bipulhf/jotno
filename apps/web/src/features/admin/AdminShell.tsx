import type { AdminDashboardDto } from '@jotno/shared/types/admin'
import { QueryClientProvider } from '@tanstack/react-query'
import { Link, Outlet, useRouterState } from '@tanstack/react-router'
import {
  ArrowLeft,
  Banknote,
  BarChart3,
  Bot,
  Bug,
  ChevronDown,
  FlaskConical,
  LayoutDashboard,
  ListChecks,
  Pill,
  Settings2,
  Syringe,
  UserRound,
  Users,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Logo } from '~/components/ui/Logo'
import { Sheet } from '~/components/ui/Sheet'
import { useDocumentTitle } from '~/hooks/use-document-title'
import { useSignedInPage } from '~/hooks/use-signed-in-page'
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
  { to: '/admin/bugs', key: 'bugs', icon: Bug },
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
                  'press flex min-h-11 items-center gap-2.5 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors md:rounded-2xl md:px-2.5',
                  on
                    ? 'bg-primary text-on-primary md:bg-surface md:text-ink md:shadow-soft'
                    : 'text-ink-2 hover:bg-surface/70 hover:text-ink',
                )}
              >
                <span
                  className={cn(
                    'inline-flex items-center justify-center md:size-8 md:rounded-xl',
                    on && 'md:bg-lilac md:text-on-accent',
                  )}
                >
                  <Icon size={18} aria-hidden />
                </span>
                <span className="flex-1">{t(`admin.nav.${n.key}`)}</span>
                {n.key === 'payments' && pending > 0 ? (
                  <span
                    className={cn(
                      'rounded-full px-1.5 text-xs font-bold tabular',
                      on ? 'bg-on-primary text-primary md:bg-high md:text-surface' : 'bg-high text-surface',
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
        className="pointer-events-none absolute inset-y-0 -right-4 w-8 bg-gradient-to-l from-bg to-transparent md:hidden"
      />
    </nav>
  )
}

/** Phones: the current section as a button that opens every section as a grid of tiles. */
function AdminMobileNav() {
  const { t } = useI18n()
  const path = useRouterState({ select: (s) => s.location.pathname })
  const dash = useAdmin<AdminDashboardDto>('/dashboard')
  const pending = dash.data?.pendingPayments ?? 0
  const [open, setOpen] = useState(false)
  const isOn = (n: (typeof NAV)[number]) =>
    'exact' in n && n.exact ? path === n.to || path === `${n.to}/` : path.startsWith(n.to)
  const current = NAV.find(isOn) ?? NAV[0]
  const CurrentIcon = current.icon
  // close the sheet once a section opens
  // biome-ignore lint/correctness/useExhaustiveDependencies: path is the trigger, not a value read inside
  useEffect(() => setOpen(false), [path])
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="press flex min-h-12 w-full items-center gap-3 rounded-full border border-line bg-surface px-3 text-left shadow-soft"
      >
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-lilac text-on-accent">
          <CurrentIcon size={18} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-ink-2">{t('admin.navLabel')}</span>
          <span className="block truncate font-semibold text-ink">{t(`admin.nav.${current.key}`)}</span>
        </span>
        {pending > 0 ? (
          <span className="rounded-full bg-high px-2 text-xs font-bold text-surface tabular">{pending}</span>
        ) : null}
        <ChevronDown size={20} aria-hidden className="text-ink-2" />
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={t('admin.navLabel')}>
        <nav aria-label={t('admin.navLabel')}>
          <ul className="grid grid-cols-2 gap-2 pb-2 min-[480px]:grid-cols-3">
            {NAV.map((n) => {
              const on = isOn(n)
              const Icon = n.icon
              return (
                <li key={n.to}>
                  <Link
                    to={n.to}
                    aria-current={on ? 'page' : undefined}
                    className={cn(
                      'press relative flex min-h-20 flex-col justify-between gap-2 rounded-card border p-3 text-sm font-semibold',
                      on
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-line bg-surface text-ink hover:bg-sunken',
                    )}
                  >
                    <Icon size={20} aria-hidden />
                    <span>{t(`admin.nav.${n.key}`)}</span>
                    {n.key === 'payments' && pending > 0 ? (
                      <span className="absolute top-2.5 right-2.5 rounded-full bg-high px-1.5 text-xs font-bold text-surface tabular">
                        {pending}
                      </span>
                    ) : null}
                  </Link>
                </li>
              )
            })}
          </ul>
          <Link
            to="/app"
            className="mt-2 flex min-h-12 items-center justify-center gap-2 rounded-full border border-line font-semibold text-ink hover:bg-sunken"
          >
            <ArrowLeft size={18} aria-hidden />
            {t('admin.backToApp')}
          </Link>
        </nav>
      </Sheet>
    </>
  )
}

/** Platform admin frame (02 §6.17): a full-height sidebar on tablets and laptops; on phones a scrolling tab row. */
export function AdminShell() {
  useSignedInPage()
  const { t } = useI18n()
  return (
    <QueryClientProvider client={getQueryClient()}>
      <div className="min-h-dvh bg-bg md:pl-64">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-4 overflow-y-auto border-r border-line bg-sunken p-4 md:flex">
          <Link
            to="/admin"
            className="flex min-h-12 items-center gap-2 rounded-full px-2 transition-opacity hover:opacity-80"
          >
            <Logo />
            <span className="min-w-0">
              <span className="block font-heading text-lg leading-tight font-bold text-heading">{t('app.name')}</span>
              <span className="block text-xs text-ink-2">{t('admin.title')}</span>
            </span>
          </Link>
          <AdminNav />
          <Link
            to="/app"
            className="mt-auto inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-primary"
          >
            <ArrowLeft size={18} aria-hidden />
            {t('admin.backToApp')}
          </Link>
        </aside>
        <header className="pt-safe sticky top-0 z-20 border-b border-line/70 bg-bg/85 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-3 px-4 pt-2">
            <Logo size="sm" />
            <p className="flex-1 font-heading text-md font-semibold">{t('admin.title')}</p>
            <Link
              to="/app"
              className="press inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold text-primary hover:bg-sunken"
            >
              <ArrowLeft size={18} aria-hidden />
              {t('admin.backToApp')}
            </Link>
          </div>
          <div className="px-4 pt-1 pb-3">
            <AdminMobileNav />
          </div>
        </header>
        <main id="main" className="min-w-0 px-4 py-4 md:px-6 md:py-6 lg:px-8">
          <div className="mx-auto max-w-[1600px] space-y-4">
            <Outlet />
          </div>
        </main>
      </div>
    </QueryClientProvider>
  )
}

/** Page title + optional right-side action, used on every admin screen. */
export function AdminHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  useDocumentTitle(title)
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="font-heading text-xl font-semibold">{title}</h1>
      {action}
    </div>
  )
}
