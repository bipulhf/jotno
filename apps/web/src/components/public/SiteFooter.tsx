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

/** Closing call-to-action panel and the site footer (a dark card with the brand, links and a big wordmark). */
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
    <footer className="mx-auto max-w-7xl px-4 pb-6 md:px-6">
      {cta ? (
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
      ) : null}

      <div className="relative mt-6 overflow-hidden rounded-panel bg-primary px-6 pt-10 pb-6 text-on-primary md:mt-8 md:px-12 md:pt-14">
        <div className="relative grid gap-10 lg:grid-cols-[1.3fr_2fr]">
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

        <p
          aria-hidden
          className="pointer-events-none mt-8 pb-[0.12em] font-heading text-[22vw] leading-[1.1] font-bold tracking-tighter whitespace-nowrap text-on-primary/[0.06] select-none md:text-[11rem] lg:text-[14rem]"
        >
          Jotno · যত্ন
        </p>

        <div className="relative mt-4 flex flex-col gap-4 border-t border-on-primary/15 pt-5 text-sm text-on-primary/70 md:flex-row md:items-center md:justify-between">
          <p>
            © {year} {t('app.name')} · {t('legal.notADoctor')}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="#top"
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-1 font-medium text-on-primary"
            >
              {t('site.footer.top')}
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-on-primary text-primary">
                <ArrowUp size={16} aria-hidden />
              </span>
            </a>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:justify-end">
        <span className="text-sm text-ink-2">{t('site.footer.prefs')}</span>
        <LanguageToggle className="w-[150px]! shrink-0" />
        <ThemeToggle />
      </div>
    </footer>
  )
}
