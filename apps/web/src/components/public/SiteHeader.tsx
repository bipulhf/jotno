import { Link } from '@tanstack/react-router'
import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { buttonClass } from '~/components/ui/Button'
import { IconButton } from '~/components/ui/IconButton'
import { LanguageToggle } from '~/components/ui/LanguageToggle'
import { Logo } from '~/components/ui/Logo'
import { ThemeToggle } from '~/components/ui/ThemeToggle'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { useNavMorph } from './use-nav-morph'

export const SITE_LINKS = [
  { href: '/#features', key: 'features' },
  { href: '/#how', key: 'how' },
  { href: '/pricing', key: 'pricing' },
  { href: '/contact', key: 'contact' },
] as const

/**
 * Public website navigation (landing, pricing, contact, legal). At the top of the page it is a full-width, see-through
 * bar; once the page scrolls it narrows into a centred frosted bar and stays there (`useNavMorph`). Width, height,
 * inset and padding transition together while the frosted surface fades in, so the two states blend.
 */
export function SiteHeader() {
  const t = useT()
  const [open, setOpen] = useState(false)
  const compact = useNavMorph()
  return (
    <header className="pt-safe sticky top-0 z-40 flex h-16 justify-center box-content">
      <nav
        aria-label={t('site.nav.label')}
        data-state={compact ? 'compact' : 'expanded'}
        className={cn(
          // size, inset and padding glide together; the frosted surface fades in faster, so text behind never shows through
          'relative flex items-center justify-between gap-2 transition-[width,max-width,height,margin,padding] duration-(--jt-dur-morph) ease-glide motion-reduce:transition-none',
          compact
            ? 'mt-3 h-13 w-[calc(100%-24px)] max-w-[1040px] pr-2 pl-4 md:w-[calc(100%-32px)] md:pr-2.5 md:pl-5'
            : 'h-16 w-full max-w-7xl px-4 md:px-7',
        )}
      >
        <div
          aria-hidden
          className={cn(
            'pointer-events-none absolute rounded-input border border-line bg-surface/70 shadow-float backdrop-blur-xl backdrop-saturate-150 transition-opacity duration-250 ease-jt motion-reduce:transition-none',
            // outset by a pixel only when floating: at full width it would stick out past the screen's edge
            compact ? '-inset-px opacity-100' : 'inset-0 opacity-0',
          )}
        />
        <div className="relative flex min-w-0 items-center gap-4 xl:gap-6">
          <Link to="/" aria-label={t('app.name')} className="flex min-h-11 items-center rounded-input pr-2">
            <span
              className={cn(
                'inline-flex origin-left items-center gap-2 transition-transform duration-(--jt-dur-morph) ease-glide motion-reduce:transition-none',
                compact && 'scale-[0.875]',
              )}
            >
              <Logo size="sm" />
              <span className="font-heading text-lg font-bold text-heading">{t('app.name')}</span>
            </span>
          </Link>
          <ul className="hidden items-center lg:flex">
            {SITE_LINKS.map((l) => (
              <li key={l.key}>
                <a
                  href={l.href}
                  className="group/nl inline-flex min-h-11 items-center px-3 text-ink-2 transition-colors duration-200 hover:text-ink"
                >
                  <span className="relative after:absolute after:inset-x-0 after:-bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-300 after:ease-glide group-hover/nl:after:scale-x-100 motion-reduce:after:transition-none">
                    {t(`site.nav.${l.key}`)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative flex shrink-0 items-center gap-1">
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
          className="animate-pop absolute inset-x-3 top-full mx-auto mt-2 max-w-[1040px] rounded-sheet border border-line bg-surface p-3 shadow-float md:inset-x-4 lg:hidden"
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
