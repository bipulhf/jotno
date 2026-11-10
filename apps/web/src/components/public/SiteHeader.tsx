import { Link } from '@tanstack/react-router'
import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { buttonClass } from '~/components/ui/Button'
import { IconButton } from '~/components/ui/IconButton'
import { LanguageToggle } from '~/components/ui/LanguageToggle'
import { Logo } from '~/components/ui/Logo'
import { ThemeToggle } from '~/components/ui/ThemeToggle'
import { useHideOnScroll } from '~/hooks/use-hide-on-scroll'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'

export const SITE_LINKS = [
  { href: '/#features', key: 'features' },
  { href: '/#how', key: 'how' },
  { href: '/pricing', key: 'pricing' },
  { href: '/contact', key: 'contact' },
] as const

/** Floating pill navigation for the public website (landing, pricing, contact, legal). */
export function SiteHeader() {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [focusInside, setFocusInside] = useState(false)
  // out of the way while reading down the page, back as soon as the page scrolls up (never while its menu is open)
  const hidden = useHideOnScroll(!open && !focusInside)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <header
      className={cn(
        'pt-safe sticky top-0 z-40 px-3 pt-3 transition-transform duration-300 ease-out motion-reduce:transition-none md:px-6',
        hidden && '-translate-y-[calc(100%+12px)]',
      )}
      onFocusCapture={() => setFocusInside(true)}
      onBlurCapture={() => setFocusInside(false)}
    >
      <nav
        aria-label={t('site.nav.label')}
        className={cn(
          'mx-auto flex max-w-7xl items-center gap-2 rounded-full border bg-surface/85 py-2 pr-2 pl-4 backdrop-blur-md transition-shadow duration-300',
          scrolled ? 'border-line shadow-float' : 'border-line/60 shadow-soft',
        )}
      >
        <Link to="/" aria-label={t('app.name')} className="flex min-h-11 items-center gap-2 rounded-full pr-2">
          <Logo size="sm" />
          <span className="font-heading text-lg font-bold text-heading">{t('app.name')}</span>
        </Link>
        <ul className="mx-auto hidden items-center gap-1 lg:flex">
          {SITE_LINKS.map((l) => (
            <li key={l.key}>
              <a
                href={l.href}
                className="inline-flex min-h-11 items-center rounded-full px-4 text-ink-2 transition-colors hover:bg-sunken hover:text-ink"
              >
                {t(`site.nav.${l.key}`)}
              </a>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-1 lg:ml-0">
          <div className="hidden items-center gap-1 md:flex">
            <LanguageToggle className="w-[136px]! shrink-0" />
            <ThemeToggle />
            <Link
              to="/login"
              className="inline-flex min-h-11 items-center rounded-full px-4 font-medium text-ink transition-colors hover:bg-sunken"
            >
              {t('site.nav.login')}
            </Link>
          </div>
          <Link to="/signup" className={buttonClass('primary', 'sm')}>
            {t('site.nav.start')}
          </Link>
          <IconButton
            className="lg:hidden"
            label={open ? t('site.nav.close') : t('site.nav.menu')}
            aria-expanded={open}
            aria-controls="site-menu"
            icon={open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
            onClick={() => setOpen((v) => !v)}
          />
        </div>
      </nav>
      {open ? (
        <div
          id="site-menu"
          className="animate-pop mx-auto mt-2 max-w-7xl rounded-sheet border border-line bg-surface p-3 shadow-float lg:hidden"
        >
          <ul className="grid gap-1">
            {SITE_LINKS.map((l) => (
              <li key={l.key}>
                <a
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-12 items-center rounded-card px-4 text-md font-medium text-ink hover:bg-sunken"
                >
                  {t(`site.nav.${l.key}`)}
                </a>
              </li>
            ))}
            <li>
              <Link
                to="/login"
                className="flex min-h-12 items-center rounded-card px-4 text-md font-medium text-ink hover:bg-sunken"
              >
                {t('site.nav.login')}
              </Link>
            </li>
          </ul>
          <div className="mt-2 flex items-center justify-between gap-2 border-t border-line px-1 pt-3 md:hidden">
            <LanguageToggle className="w-[150px]! shrink-0" />
            <ThemeToggle />
          </div>
        </div>
      ) : null}
    </header>
  )
}
