import type { AdminDashboardDto } from '@jotno/shared/types/admin'
import type { AdminBugReportDto } from '@jotno/shared/types/feedback'
import { QueryClientProvider } from '@tanstack/react-query'
import { Link, Outlet, useRouterState } from '@tanstack/react-router'
import { ArrowLeft, ChevronDown } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { Logo } from '~/components/ui/Logo'
import { Sheet } from '~/components/ui/Sheet'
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

/** Tablets and laptops: the sections, grouped by area, down a full-height sidebar. */
function AdminNav() {
  const { t } = useI18n()
  const path = useRouterState({ select: (s) => s.location.pathname })
  const badges = useBadges()
  return (
    <nav aria-label={t('admin.navLabel')} className="space-y-3">
      {NAV_GROUPS.map((g) => (
        <div key={g.key} className="space-y-0.5">
          <p className="px-2.5 text-xs font-semibold text-ink-2">{t(`admin.group.${g.key}`)}</p>
          <ul className="space-y-0.5">
            {g.items.map((n) => {
              const on = isActive(n, path)
              const Icon = n.icon
              const badge = badges[n.key]
              return (
                <li key={n.to}>
                  <Link
                    to={n.to}
                    aria-current={on ? 'page' : undefined}
                    className={cn(
                      'press flex min-h-11 items-center gap-2.5 rounded-2xl px-2 text-sm font-medium transition-colors',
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
                    <span className="min-w-0 flex-1 truncate">{t(`admin.nav.${n.key}`)}</span>
                    {badge ? <Badge {...badge} /> : null}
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
        className="press flex min-h-12 w-full items-center gap-3 rounded-full border border-line bg-surface px-2 text-left shadow-soft"
      >
        <span className={cn('inline-flex size-9 items-center justify-center rounded-full', TONE_CHIP[tone])}>
          <CurrentIcon size={18} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-ink-2">{t('admin.navLabel')}</span>
          <span className="block truncate font-semibold text-ink">{t(`admin.nav.${current.key}`)}</span>
        </span>
        {waiting ? <Badge count={waiting} tone="danger" /> : null}
        <ChevronDown size={20} aria-hidden className="mr-1 text-ink-2" />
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
                    <li key={n.to}>
                      <Link
                        to={n.to}
                        aria-current={on ? 'page' : undefined}
                        className={cn(
                          'press flex min-h-14 items-center gap-2.5 rounded-card border p-2.5 text-sm font-semibold',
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
                        <span className="min-w-0 flex-1">{t(`admin.nav.${n.key}`)}</span>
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

/** Platform admin frame (02 §6.17): a full-height grouped sidebar on tablets and laptops; on phones a menu sheet. */
export function AdminShell() {
  useSignedInPage()
  const { t } = useI18n()
  return (
    <QueryClientProvider client={getQueryClient()}>
      <div className="min-h-dvh bg-bg md:pl-64">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-4 overflow-y-auto border-r border-line bg-sunken px-3 py-3 md:flex">
          <Link
            to="/admin"
            className="flex min-h-12 items-center gap-2.5 rounded-full px-2 transition-opacity hover:opacity-80"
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
          <div className="flex items-center gap-3 px-4 pt-1.5">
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
          <div className="px-4 pt-0.5 pb-2">
            <AdminMobileNav />
          </div>
        </header>
        <main id="main" className="min-w-0 px-4 py-5 md:px-6 md:py-7 lg:px-10">
          <div className="mx-auto max-w-[1400px] space-y-5">
            <Outlet />
          </div>
        </main>
      </div>
    </QueryClientProvider>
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
    <div className="space-y-2">
      {back}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-72 items-center gap-3">
          {icon ?? (
            <span
              className={cn('inline-flex size-11 shrink-0 items-center justify-center rounded-2xl', TONE_CHIP[tone])}
            >
              <Icon size={22} aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <h1 className="font-heading text-xl leading-tight font-semibold break-words">{title}</h1>
            {description ? <p className="max-w-[70ch] text-sm text-ink-2">{description}</p> : null}
          </div>
        </div>
        {action}
      </div>
    </div>
  )
}
