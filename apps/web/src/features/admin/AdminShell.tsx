import type { AdminDashboardDto } from '@jotno/shared/types/admin'
import type { AdminBugReportDto } from '@jotno/shared/types/feedback'
import { QueryClientProvider } from '@tanstack/react-query'
import { Link, Outlet, useRouterState } from '@tanstack/react-router'
import { ArrowLeft, ChevronDown, ChevronRight, ShieldCheck } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { Logo } from '~/components/ui/Logo'
import { Sheet } from '~/components/ui/Sheet'
import { useAppSkin } from '~/hooks/use-app-skin'
import { useDocumentTitle } from '~/hooks/use-document-title'
import { useSignedInPage } from '~/hooks/use-signed-in-page'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { getQueryClient } from '~/lib/query-client'
import { isActive, NAV_GROUPS, type NavKey, sectionFor, TONE_CHIP } from './admin-sections'
import { useAdmin } from './queries'

/** Counts that want the admin: pending payments, failed jobs, open problem reports. */
function useBadges(): Partial<Record<NavKey, { count: number; tone: 'danger' | 'warning' }>> {
  const dash = useAdmin<AdminDashboardDto>('/dashboard')
  const bugs = useAdmin<{ reports: AdminBugReportDto[] }>('/bug-reports?status=open')
  const out: ReturnType<typeof useBadges> = {}
  const pending = dash.data?.pendingPayments ?? 0
  const failed = dash.data?.jobs.failed ?? 0
  const open = bugs.data?.reports.length ?? 0
  if (pending) out.payments = { count: pending, tone: 'danger' }
  if (failed) out.jobs = { count: failed, tone: 'danger' }
  if (open) out.bugs = { count: open, tone: 'warning' }
  return out
}

function Badge({ count, tone }: { count: number; tone: 'danger' | 'warning' }) {
  return (
    <span
      className={cn(
        'inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular',
        tone === 'danger' ? 'bg-high text-surface' : 'bg-amber-bg text-amber',
      )}
    >
      {count}
    </span>
  )
}

/** Tablets (80 px compact rail) and laptops (256 px sidebar): sections grouped by area. */
function AdminNav() {
  const { t } = useI18n()
  const path = useRouterState({ select: (s) => s.location.pathname })
  const badges = useBadges()
  return (
    <nav aria-label={t('admin.navLabel')} className="space-y-3">
      {NAV_GROUPS.map((g, gi) => (
        <div key={g.key} className="space-y-0.5">
          {gi > 0 ? <div className="mx-2 my-1.5 border-t border-line/70 lg:hidden" aria-hidden /> : null}
          <p className="admin-nav-group hidden px-2.5 text-xs font-semibold text-ink-2 lg:block">
            {t(`admin.group.${g.key}`)}
          </p>
          <ul className="space-y-0.5">
            {g.items.map((n) => {
              const on = isActive(n, path)
              const Icon = n.icon
              const badge = badges[n.key]
              const label = t(`admin.nav.${n.key}`)
              return (
                <li key={n.to}>
                  <Link
                    to={n.to}
                    activeOptions={{ exact: Boolean(n.exact) }}
                    title={label}
                    aria-current={on ? 'page' : undefined}
                    className={cn(
                      'admin-nav-link press relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-[11px] leading-tight font-medium transition-colors lg:min-h-11 lg:flex-row lg:justify-start lg:gap-2.5 lg:px-2 lg:py-0 lg:text-sm',
                      on ? 'bg-surface text-ink shadow-soft' : 'text-ink-2 hover:bg-surface/70 hover:text-ink',
                    )}
                  >
                    <span
                      className={cn(
                        'inline-flex size-8 shrink-0 items-center justify-center rounded-xl transition-colors',
                        on ? TONE_CHIP[g.key] : 'text-ink-2',
                      )}
                    >
                      <Icon size={18} aria-hidden />
                    </span>
                    <span className="max-w-full min-w-0 truncate lg:flex-1">{label}</span>
                    {badge ? (
                      <span className="absolute top-1 right-1 lg:static">
                        <Badge {...badge} />
                      </span>
                    ) : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

/** Phones: the current section as a button that opens every section, grouped, as tiles. */
function AdminMobileNav() {
  const { t } = useI18n()
  const path = useRouterState({ select: (s) => s.location.pathname })
  const badges = useBadges()
  const [open, setOpen] = useState(false)
  const { item: current, tone } = sectionFor(path)
  const CurrentIcon = current.icon
  const waiting = Object.values(badges).reduce((a, b) => a + b.count, 0)
  // close the sheet once a section opens
  // biome-ignore lint/correctness/useExhaustiveDependencies: path is the trigger, not a value read inside
  useEffect(() => setOpen(false), [path])
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="press flex min-h-12 w-full items-center gap-3 rounded-full border border-line bg-surface px-2 text-left shadow-soft transition-colors hover:border-primary/40"
      >
        <span className={cn('inline-flex size-9 shrink-0 items-center justify-center rounded-full', TONE_CHIP[tone])}>
          <CurrentIcon size={18} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-ink-2">{t('admin.navLabel')}</span>
          <span className="block truncate font-semibold text-ink">{t(`admin.nav.${current.key}`)}</span>
        </span>
        {waiting ? <Badge count={waiting} tone="danger" /> : null}
        <ChevronDown size={20} aria-hidden className="mr-1 shrink-0 text-ink-2" />
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={t('admin.navLabel')}>
        <nav aria-label={t('admin.navLabel')} className="space-y-4 pb-2">
          {NAV_GROUPS.map((g) => (
            <div key={g.key}>
              <p className="pb-1.5 text-sm font-semibold text-ink-2">{t(`admin.group.${g.key}`)}</p>
              <ul className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-3">
                {g.items.map((n) => {
                  const on = isActive(n, path)
                  const Icon = n.icon
                  const badge = badges[n.key]
                  return (
                    <li key={n.to} className="min-w-0">
                      <Link
                        to={n.to}
                        activeOptions={{ exact: Boolean(n.exact) }}
                        aria-current={on ? 'page' : undefined}
                        className={cn(
                          'press flex min-h-14 min-w-0 items-center gap-2 rounded-card border p-2.5 text-sm font-semibold',
                          on
                            ? 'border-primary bg-surface text-ink ring-1 ring-primary'
                            : 'border-line bg-surface text-ink hover:bg-sunken',
                        )}
                      >
                        <span
                          className={cn(
                            'inline-flex size-8 shrink-0 items-center justify-center rounded-xl',
                            TONE_CHIP[g.key],
                          )}
                        >
                          <Icon size={18} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1 break-words">{t(`admin.nav.${n.key}`)}</span>
                        {badge ? <Badge {...badge} /> : null}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
          <Link
            to="/app"
            className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-line font-semibold text-ink hover:bg-sunken"
          >
            <ArrowLeft size={18} aria-hidden />
            {t('admin.backToApp')}
          </Link>
        </nav>
      </Sheet>
    </>
  )
}

/** Platform admin frame (02 §6.17): compact rail on tablets, full sidebar on laptops, menu sheet on phones. */
export function AdminShell() {
  useSignedInPage()
  useAppSkin()
  const { t } = useI18n()
  return (
    <QueryClientProvider client={getQueryClient()}>
      <div className="workspace-shell min-h-dvh bg-bg md:pl-20 lg:pl-60">
        <aside className="admin-sidebar fixed inset-y-0 left-0 z-30 hidden flex-col gap-4 overflow-y-auto bg-sunken px-2 py-3 md:flex md:w-20 lg:w-60 lg:px-4 lg:py-6">
          <Link
            to="/admin"
            title={t('admin.title')}
            className="flex min-h-12 items-center justify-center gap-2.5 rounded-full px-1 transition-opacity hover:opacity-80 lg:justify-start lg:px-2"
          >
            <Logo />
            <span className="hidden min-w-0 lg:block">
              <span className="block font-heading text-lg leading-tight font-bold text-heading lg:text-[1.75rem]">
                {t('app.name')}
              </span>
              <span className="block text-xs text-ink-2">{t('admin.title')}</span>
            </span>
          </Link>
          <AdminNav />
          <Link
            to="/app"
            title={t('admin.backToApp')}
            aria-label={t('admin.backToApp')}
            className="mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-surface px-0 text-sm font-semibold text-ink transition-colors hover:border-primary lg:justify-start lg:px-4"
          >
            <ArrowLeft size={18} aria-hidden />
            <span className="sr-only lg:not-sr-only">{t('admin.backToApp')}</span>
          </Link>
        </aside>
        <header className="pt-safe sticky top-0 z-20 border-b border-line/70 bg-bg/85 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-2.5 px-4 pt-1.5">
            <Logo size="sm" />
            <p className="min-w-0 flex-1 truncate font-heading text-md font-semibold">{t('admin.title')}</p>
            <Link
              to="/app"
              className="press inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-semibold text-primary hover:bg-sunken"
            >
              <ArrowLeft size={18} aria-hidden />
              {t('admin.backToApp')}
            </Link>
          </div>
          <div className="px-4 pt-0.5 pb-2">
            <AdminMobileNav />
          </div>
        </header>
        <AdminDesktopBar />
        <main id="main" className="admin-content min-w-0 px-4 py-5 md:px-6 md:py-6 lg:px-10 lg:py-8">
          <div className="w-full space-y-5 lg:space-y-7">
            <Outlet />
          </div>
        </main>
      </div>
    </QueryClientProvider>
  )
}

function AdminDesktopBar() {
  const { t } = useI18n()
  const path = useRouterState({ select: (s) => s.location.pathname })
  const { item } = sectionFor(path)
  return (
    <div className="hidden min-h-18 items-center justify-between gap-4 border-b border-line px-10 lg:flex">
      <p className="flex items-center gap-3 text-sm text-ink-2">
        {t('admin.title')}
        <ChevronRight size={15} aria-hidden />
        <span className="font-medium text-ink">{t(`admin.nav.${item.key}`)}</span>
      </p>
      <p className="flex items-center gap-2 text-xs text-ink-2">
        <ShieldCheck size={17} aria-hidden />
        {t('admin.desktopWorkspace')}
      </p>
    </div>
  )
}

/**
 * Page title with its section's icon chip, an optional line saying what the page is for, and an optional
 * action on the right. Detail pages pass `back` (a link above the title) and usually an avatar as `icon`.
 */
export function AdminHeader({
  title,
  description,
  action,
  icon,
  back,
}: {
  title: string
  description?: ReactNode
  action?: ReactNode
  icon?: ReactNode
  back?: ReactNode
}) {
  useDocumentTitle(title)
  const path = useRouterState({ select: (s) => s.location.pathname })
  const { item, tone } = sectionFor(path)
  const Icon = item.icon
  return (
    <div className="admin-page-header space-y-2">
      {back}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
          {icon ?? (
            <span
              className={cn('inline-flex size-11 shrink-0 items-center justify-center rounded-2xl', TONE_CHIP[tone])}
            >
              <Icon size={22} aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <h1 className="font-heading text-xl leading-tight font-semibold break-words md:text-2xl lg:text-[2rem]">
              {title}
            </h1>
            {description ? <p className="max-w-[70ch] text-sm text-ink-2 lg:mt-2">{description}</p> : null}
          </div>
        </div>
        {action}
      </div>
    </div>
  )
}
