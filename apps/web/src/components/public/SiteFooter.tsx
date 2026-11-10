import { Link } from '@tanstack/react-router'
import { ArrowRight, ArrowUp, Mail } from 'lucide-react'
import { buttonClass } from '~/components/ui/Button'
import { LanguageToggle } from '~/components/ui/LanguageToggle'
import { Logo } from '~/components/ui/Logo'
import { ThemeToggle } from '~/components/ui/ThemeToggle'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'

const linkClass =
  'inline-flex min-h-11 min-w-11 items-center text-on-primary/70 transition-colors hover:text-on-primary'

/** Closing call-to-action panel, then the full-width site footer band (brand, links, preferences, wordmark). */
export function SiteFooter({ cta = true }: { cta?: boolean }) {
  const { t, locale } = useI18n()
  const year = new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en', { useGrouping: false }).format(
    new Date().getFullYear(),
  )
  const columns = [
    {
      title: t('site.footer.product'),
      links: [
        { href: '/#features', label: t('site.nav.features') },
        { href: '/#how', label: t('site.nav.how') },
        { to: '/pricing', label: t('site.nav.pricing') },
      ],
    },
    {
      title: t('site.footer.account'),
      links: [
        { to: '/signup', label: t('site.nav.start') },
        { to: '/login', label: t('site.nav.login') },
        { to: '/forgot', label: t('auth.login.forgot') },
      ],
    },
    {
      title: t('site.footer.company'),
      links: [
        { to: '/contact', label: t('site.nav.contact') },
        { to: '/privacy', label: t('legal.privacy') },
        { to: '/terms', label: t('legal.terms') },
      ],
    },
  ] as const
  return (
    <>
      {cta ? (
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <section className="reveal relative mt-16 overflow-hidden rounded-panel bg-lilac px-6 py-12 text-on-accent md:mt-24 md:px-14 md:py-16">
            <span
              aria-hidden
              className="animate-drift absolute -top-16 -right-10 size-56 rounded-full bg-sun md:size-72"
            />
            <span
              aria-hidden
              className="animate-drift absolute -right-6 -bottom-24 size-44 rounded-full bg-peach md:size-60"
              style={{ '--i': 1 } as React.CSSProperties}
            />
            <div className="relative grid items-end gap-8 md:grid-cols-[1fr_auto]">
              <div className="max-w-xl space-y-4">
                <h2 className="text-[2rem] leading-tight font-semibold tracking-tight text-on-accent md:text-[3rem]">
                  {t('site.cta.title')}
                </h2>
                <p className="text-md text-on-accent/80">{t('site.cta.body')}</p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link to="/signup" className={buttonClass('primary')}>
                  {t('site.cta.primary')}
                  <ArrowRight size={18} aria-hidden />
                </Link>
                <Link to="/login" className={cn(buttonClass('secondary'), 'border-on-accent/30 bg-surface/70')}>
                  {t('site.nav.login')}
                </Link>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      <footer
        className={cn('relative w-full overflow-hidden bg-primary text-on-primary', cta ? 'mt-16 md:mt-24' : 'mt-16')}
      >
        <div className="mx-auto grid max-w-7xl gap-10 px-4 pt-14 md:px-6 md:pt-20 lg:grid-cols-[1.3fr_2fr]">
          <div className="space-y-5">
            <Link to="/" className="inline-flex min-h-11 items-center gap-2.5">
              <Logo size="sm" inverse />
              <span className="font-heading text-xl font-bold">{t('app.name')}</span>
            </Link>
            <p className="max-w-sm text-on-primary/70">{t('site.footer.tagline')}</p>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/signup"
                className="press inline-flex min-h-11 items-center gap-2 rounded-full bg-on-primary px-5 font-semibold text-primary transition-opacity hover:opacity-90"
              >
                {t('site.nav.start')}
                <ArrowRight size={16} aria-hidden />
              </Link>
              <Link
                to="/contact"
                className="press inline-flex min-h-11 items-center gap-2 rounded-full border border-on-primary/25 px-5 font-semibold transition-colors hover:bg-on-primary/10"
              >
                <Mail size={16} aria-hidden />
                {t('site.footer.write')}
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {columns.map((c) => (
              <nav key={c.title} aria-label={c.title} className="space-y-3">
                <h2 className="text-sm font-semibold text-on-primary">{c.title}</h2>
                <ul>
                  {c.links.map((l) => (
                    <li key={l.label}>
                      {'href' in l ? (
                        <a href={l.href} className={linkClass}>
                          {l.label}
                        </a>
                      ) : (
                        <Link to={l.to} className={linkClass}>
                          {l.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mx-auto mt-12 flex max-w-7xl flex-col gap-4 px-4 md:flex-row md:items-center md:justify-between md:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-on-primary/70">{t('site.footer.prefs')}</span>
            <div className="flex items-center gap-1 rounded-full bg-surface p-1 text-ink">
              <LanguageToggle className="w-[150px]! shrink-0" />
              <ThemeToggle />
            </div>
          </div>
          <a
            href="#top"
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-full px-1 font-medium text-on-primary md:self-auto"
          >
            {t('site.footer.top')}
            <span className="inline-flex size-8 items-center justify-center rounded-full bg-on-primary text-primary">
              <ArrowUp size={16} aria-hidden />
            </span>
          </a>
        </div>

        {/* decorative wordmark drawn by CSS, so it is never read out or checked as text */}
        <p
          aria-hidden
          data-wordmark="Jotno · যত্ন"
          className="pointer-events-none mt-2 overflow-hidden px-2 pb-[0.12em] text-center font-heading text-[clamp(4rem,15vw,17rem)] leading-[1.1] font-bold tracking-tighter whitespace-nowrap text-on-primary/[0.07] select-none before:content-[attr(data-wordmark)]"
        />

        <div className="border-t border-on-primary/15">
          <p className="mx-auto max-w-7xl px-4 py-5 text-sm text-on-primary/70 md:px-6">
            © {year} {t('app.name')} · {t('legal.notADoctor')}
          </p>
        </div>
      </footer>
    </>
  )
}
