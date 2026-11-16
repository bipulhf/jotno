import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { OfflineBanner } from '~/components/ui/OfflineBanner'
import { useEmergencySync } from '~/features/emergency/queries'
import { registerBugReporter } from '~/features/feedback/bug-report'
import { LockScreen } from '~/features/lock/LockScreen'
import { useKeyboardInset } from '~/hooks/use-keyboard-inset'
import { useSignedInPage } from '~/hooks/use-signed-in-page'
import { useI18n } from '~/i18n/context'
import { describeSession } from '~/lib/analytics'
import { setApiErrorHandler } from '~/lib/api'
import { useLocked, watchLock } from '~/lib/app-lock'
import { captureStore } from '~/lib/capture-store'
import { startOutboxSync } from '~/lib/outbox-sync'
import { familyQuery, meQuery } from '~/lib/queries'
import { getQueryClient } from '~/lib/query-client'
import { useInbox } from '~/lib/record-queries'
import { applyTextSize, applyTheme } from '~/lib/theme'
import { AppNav } from './AppNav'
import { AddSheetContext } from './add-sheet-context'
import { UploadPill } from './UploadPill'

// The add sheet (radix/vaul + upload helpers) loads on first open, and quietly once the app is idle.
const loadAddSheet = () => import('./AddSheet')
const AddSheet = lazy(async () => ({ default: (await loadAddSheet()).AddSheet }))
const BugReportSheet = lazy(async () => ({
  default: (await import('~/features/feedback/BugReportSheet')).BugReportSheet,
}))

/** Keep device prefs in sync with the account (language, theme, text size). */
function usePrefsSync() {
  const { locale, setLocale } = useI18n()
  const me = useQuery(meQuery)
  const user = me.data?.user
  const applied = useRef('')
  useEffect(() => {
    if (!user) return
    const key = `${user.theme}|${user.textSize}|${user.locale}`
    if (applied.current === key) return
    applied.current = key
    applyTheme(user.theme)
    applyTextSize(user.textSize)
    if (user.locale !== locale) void setLocale(user.locale)
  }, [user, locale, setLocale])
  const plan = me.data?.family.planCode
  // a few general settings for grouping usage statistics; never an id, a name or a number
  useEffect(() => {
    if (!user || !plan) return
    describeSession({ locale: user.locale, theme: user.theme, plan })
  }, [user, plan])
}

function ShellInner() {
  useSignedInPage()
  const [addOpen, setAddOpenState] = useState(false)
  const [addMounted, setAddMounted] = useState(false)
  const setAddOpen = (o: boolean) => {
    if (o) setAddMounted(true)
    setAddOpenState(o)
  }
  const openAdd = (memberId?: string | null | unknown) => {
    if (typeof memberId === 'string' && memberId) captureStore.set({ memberId })
    setAddOpen(true)
  }
  // "Report a problem" opens from settings or any error box (loads on first use)
  const [bug, setBug] = useState<{ open: boolean; error: string | null } | null>(null)
  useEffect(() => registerBugReporter((error) => setBug({ open: true, error })), [])
  useEffect(() => {
    const idle = () => void loadAddSheet()
    const id = setTimeout(() => ('requestIdleCallback' in window ? window.requestIdleCallback(idle) : idle()), 4000)
    return () => clearTimeout(id)
  }, [])
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  // immersive screens (camera, lock, onboarding, the QR) have no navigation at all
  const hideNav = /\/(capture|lock|onboarding|emergency\/qr)/.test(pathname)
  // form screens keep the rail/sidebar on tablet and desktop; only the phone's bottom bar steps aside
  const formScreen =
    /\/(share|add\/)/.test(pathname) ||
    /\/app\/(family\/[^/]+\/edit|settings\/password|settings\/plan\/pay|records\/[^/]+\/edit)$/.test(pathname) ||
    // a record keeps its own action bar at the thumb instead of the tabs
    /\/app\/records\/(?!episodes$)[^/]+$/.test(pathname)
  usePrefsSync()
  // offline: every emergency card on each start, and send whatever waited for internet (01 §11)
  useEmergencySync()
  useEffect(() => startOutboxSync(), [])
  // the bottom nav steps aside while the on-screen keyboard is up (forms and the chat composer need the room)
  const keyboard = useKeyboardInset()
  const family = useQuery(familyQuery)
  const me = useQuery(meQuery)
  const inbox = useInbox()
  useEffect(() => {
    setApiErrorHandler((e) => {
      if (e.status === 401) void navigate({ to: '/login', search: { next: window.location.pathname } })
      if (e.code === 'PASSWORD_CHANGE_REQUIRED') void navigate({ to: '/set-password' })
    })
    return () => setApiErrorHandler(null)
  }, [navigate])
  return (
    <AddSheetContext.Provider value={{ open: openAdd }}>
      <div className={hideNav ? 'workspace-shell min-h-dvh' : 'workspace-shell min-h-dvh md:pl-[88px] lg:pl-60'}>
        <OfflineBanner />
        <main
          id="main"
          className={
            hideNav
              ? ''
              : formScreen
                ? 'app-workspace md:pb-8 min-[100rem]:mx-auto min-[100rem]:max-w-[100rem]'
                : 'app-workspace pb-nav md:pb-8 min-[100rem]:mx-auto min-[100rem]:max-w-[100rem]'
          }
        >
          <Outlet />
        </main>
      </div>
      <AppNav
        onAdd={() => setAddOpen(true)}
        hidden={hideNav}
        phoneHidden={formScreen || keyboard > 0}
        reviewCount={(inbox.data?.counts.ready ?? 0) + (inbox.data?.counts.failed ?? 0)}
      />
      {addMounted ? (
        <Suspense fallback={null}>
          <AddSheet open={addOpen} onOpenChange={setAddOpen} family={family.data} myMemberId={me.data?.memberId} />
        </Suspense>
      ) : null}
      {bug ? (
        <Suspense fallback={null}>
          <BugReportSheet
            open={bug.open}
            error={bug.error}
            onOpenChange={(open) => setBug((b) => (b ? { ...b, open } : b))}
          />
        </Suspense>
      ) : null}
      {hideNav || formScreen ? null : <UploadPill />}
    </AddSheetContext.Provider>
  )
}

/** Authenticated app frame: navigation (bottom/rail/sidebar), offline banner, add sheet. */
export function AppShell() {
  const locked = useLocked()
  useEffect(() => watchLock(), [])
  // locked: only the lock screen exists — the shell (and its queries) is not even mounted (03 §9)
  if (locked) return <LockScreen />
  return (
    <QueryClientProvider client={getQueryClient()}>
      <ShellInner />
    </QueryClientProvider>
  )
}
