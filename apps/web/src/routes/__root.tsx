import { createRootRoute, HeadContent, Outlet, Scripts, useRouterState } from '@tanstack/react-router'
import { LucideProvider } from 'lucide-react'
import { useEffect } from 'react'
import { Toaster } from 'sonner'
import { NotFoundPage } from '~/components/NotFoundPage'
import { I18nProvider, useI18n } from '~/i18n/context'
import { getInitialLocale } from '~/i18n/initial-locale'
import { loadCatalog, translate } from '~/i18n/runtime'
import { startAnalytics, track, trackPage } from '~/lib/analytics'
import { localeOf } from '~/lib/seo'
import { registerServiceWorker } from '~/lib/sw-register'
import { THEME_BOOT_SCRIPT, watchSystemTheme } from '~/lib/theme'
import appCss from '~/styles/globals.css?url'

export const Route = createRootRoute({
  beforeLoad: async () => {
    const locale = getInitialLocale()
    await loadCatalog(locale)
    return { locale }
  },
  head: (ctx) => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      // defaults; every page sets its own title (and public pages their description and social card)
      { title: translate(localeOf(ctx), 'seo.home.title') },
      { name: 'description', content: translate(localeOf(ctx), 'seo.home.description') },
      { name: 'application-name', content: 'Jotno' },
      { name: 'format-detection', content: 'telephone=no' },
      { name: 'theme-color', content: '#FDFDFE' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
      { name: 'apple-mobile-web-app-title', content: 'Jotno' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'manifest', href: '/manifest.webmanifest' },
      { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/icons/favicon-32.png?v=2' },
      { rel: 'icon', type: 'image/png', sizes: '48x48', href: '/icons/favicon-48.png?v=2' },
      { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png?v=2' },
      {
        rel: 'preload',
        href: '/fonts/hanken-grotesk-latin.woff2',
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'preload',
        href: '/fonts/solaimanlipi-bengali-400.woff2',
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous',
      },
    ],
    scripts: [{ children: THEME_BOOT_SCRIPT }],
  }),
  component: RootComponent,
  notFoundComponent: NotFoundPage,
})

function RootComponent() {
  const { locale } = Route.useRouteContext()
  return (
    <I18nProvider initialLocale={locale}>
      <RootDocument />
    </I18nProvider>
  )
}

function RootDocument() {
  const { locale, t } = useI18n()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  useEffect(() => watchSystemTheme(), [])
  // usage statistics load once the page is idle (never on /s/ and /e/ pages)
  useEffect(() => {
    const go = () => void startAnalytics()
    const id = setTimeout(() => ('requestIdleCallback' in window ? window.requestIdleCallback(go) : go()), 1500)
    const onError = (e: ErrorEvent) => track('exception', { description: e.error?.name ?? 'Error', fatal: false })
    const onRejection = (e: PromiseRejectionEvent) =>
      track('exception', { description: (e.reason as Error | undefined)?.name ?? 'Rejection', fatal: false })
    const onInstalled = () => track('app_installed')
    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      clearTimeout(id)
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])
  useEffect(() => trackPage(pathname), [pathname])
  // biome-ignore lint/correctness/useExhaustiveDependencies: register once with the first locale's labels
  useEffect(() => {
    // the shared doctor page and the emergency card are for strangers: no service worker, no app download
    if (/^\/(s|e)\//.test(window.location.pathname)) return
    registerServiceWorker({ update: t('state.updateAvailable'), refresh: t('action.refresh') })
  }, [])
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <LucideProvider strokeWidth={1.75}>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-input focus:bg-surface focus:p-3"
          >
            {t('app.skipToContent')}
          </a>
          <Outlet />
          <Toaster
            position="bottom-center"
            offset={{ bottom: 'calc(80px + env(safe-area-inset-bottom))' }}
            mobileOffset={{ bottom: 'calc(80px + env(safe-area-inset-bottom))' }}
            duration={4000}
            toastOptions={{ className: 'jt-toast' }}
          />
        </LucideProvider>
        <Scripts />
      </body>
    </html>
  )
}
