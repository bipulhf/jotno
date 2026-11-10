import { Link } from '@tanstack/react-router'
import { ArrowLeft, Bell, FileText, MessageCircleQuestion } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { LanguageToggle } from '~/components/ui/LanguageToggle'
import { Logo } from '~/components/ui/Logo'
import { ThemeToggle } from '~/components/ui/ThemeToggle'
import { PhoneMock } from '~/features/site/Mocks'
import { useT } from '~/i18n/context'

const POINTS = [
  { key: 'scan', icon: FileText },
  { key: 'ask', icon: MessageCircleQuestion },
  { key: 'remind', icon: Bell },
] as const

/** The product panel beside sign-up / log-in forms on laptops. */
function ShowcasePanel() {
  const t = useT()
  return (
    <aside
      aria-hidden
      className="relative hidden overflow-hidden rounded-panel bg-lilac p-12 text-on-accent lg:flex lg:flex-col lg:justify-between"
    >
      <span className="absolute -top-24 -right-20 size-80 rounded-full bg-sun" />
      <span className="absolute -bottom-28 -left-16 size-72 rounded-full bg-peach" />
      <div className="relative max-w-md space-y-4">
        <p className="animate-enter text-[2.5rem] leading-[1.12] font-semibold tracking-tight">
          {t('site.auth.panelTitle')}
        </p>
        <ul className="space-y-2.5">
          {POINTS.map(({ key, icon: Icon }, i) => (
            <li
              key={key}
              className="animate-enter flex items-center gap-3 text-md font-medium"
              style={{ '--i': i + 1 } as CSSProperties}
            >
              <span className="inline-flex size-9 items-center justify-center rounded-full bg-surface/80">
                <Icon size={18} />
              </span>
              {t(`site.auth.point.${key}`)}
            </li>
          ))}
        </ul>
      </div>
      <div className="relative mt-10 flex justify-center">
        <PhoneMock className="animate-enter" />
        <div
          className="animate-float absolute top-10 left-0 w-52 rounded-sheet bg-surface p-4 text-ink shadow-float xl:left-6"
          style={{ '--jt-tilt': '-3deg' } as CSSProperties}
        >
          <p className="text-sm font-semibold">{t('site.hero.linkTitle')}</p>
          <p className="text-sm text-ink-2">{t('site.hero.linkMeta')}</p>
        </div>
        <div
          className="animate-float absolute right-0 bottom-16 w-48 rounded-sheet bg-sun p-4 shadow-float xl:right-6"
          style={{ '--jt-tilt': '3deg', '--i': 1 } as CSSProperties}
        >
          <p className="font-heading text-xl font-bold">{t('site.hero.remindValue')}</p>
          <p className="text-sm">{t('site.hero.remindMeta')}</p>
        </div>
      </div>
    </aside>
  )
}

/**
 * Frame for sign-up, log-in, password and verification screens. Phones: an app-like screen with a
 * pastel header and the form on a sheet. Laptops: the form beside a large product panel.
 */
export function PublicShell({ title, subtitle, children }: { title?: string; subtitle?: string; children: ReactNode }) {
  const t = useT()
  return (
    <div className="min-h-dvh bg-bg lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-3 lg:p-3">
      <div className="relative flex min-h-dvh flex-col lg:min-h-[calc(100dvh-24px)]">
        <div className="relative overflow-hidden bg-lilac pb-14 text-on-accent lg:bg-transparent lg:pb-0 lg:text-ink">
          <span aria-hidden className="absolute -top-16 -right-12 size-44 rounded-full bg-sun lg:hidden" />
          <header className="pt-safe relative mx-auto flex w-full max-w-xl items-center justify-between gap-2 px-4 pt-3 lg:max-w-none lg:px-8 lg:pt-5">
            <Link
              to="/"
              aria-label={t('app.name')}
              className="flex min-h-12 min-w-12 items-center gap-2 rounded-full pr-2 transition-opacity hover:opacity-80"
            >
              <Logo />
              <span className="hidden font-heading text-lg font-bold min-[360px]:inline">{t('app.name')}</span>
            </Link>
            <div className="flex shrink-0 items-center gap-1">
              <ThemeToggle />
              <LanguageToggle className="w-[136px]! shrink-0" />
            </div>
          </header>
          {title ? (
            <div className="relative mx-auto w-full max-w-xl px-4 pt-6 lg:max-w-md lg:px-0 lg:pt-16">
              <Link
                to="/"
                className="mb-4 hidden min-h-10 items-center gap-1.5 rounded-full text-sm font-medium text-ink-2 transition-colors hover:text-ink lg:inline-flex"
              >
                <ArrowLeft size={16} aria-hidden />
                {t('site.auth.back')}
              </Link>
              <h1 className="animate-enter text-[2rem] leading-[1.15] font-semibold tracking-tight text-on-accent lg:text-[2.75rem] lg:text-heading">
                {title}
              </h1>
              {subtitle ? (
                <p className="animate-enter mt-2 text-on-accent/80 lg:text-ink-2" style={{ '--i': 1 } as CSSProperties}>
                  {subtitle}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
        <main
          id="main"
          className="animate-enter relative -mt-8 flex-1 rounded-t-sheet bg-bg px-4 pt-7 pb-10 lg:mt-0 lg:rounded-none lg:pt-8"
          style={{ '--i': 2 } as CSSProperties}
        >
          <div className="mx-auto w-full max-w-xl lg:max-w-md">{children}</div>
        </main>
      </div>
      <ShowcasePanel />
    </div>
  )
}
