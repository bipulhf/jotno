import { Link } from '@tanstack/react-router'
import { ArrowRight, ArrowUp } from 'lucide-react'
import { buttonClass } from '~/components/ui/Button'
import { LanguageToggle } from '~/components/ui/LanguageToggle'
import { Logo } from '~/components/ui/Logo'
import { ThemeToggle } from '~/components/ui/ThemeToggle'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'

const linkClass = 'inline-flex min-h-11 min-w-11 items-center text-ink-2 transition-colors hover:text-ink'

/** Closing call-to-action panel and the site footer. */
export function SiteFooter({ cta = true }: { cta?: boolean }) {
  const { t, locale } = useI18n()
  const year = new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en', { useGrouping: false }).format(
    new Date().getFullYear(),
  )
  return (
    <footer className="mx-auto max-w-7xl px-4 pb-8 md:px-6">
      {cta ? (
        <section className="reveal relative mt-16 overflow-hidden rounded-panel bg-lilac px-6 py-12 text-on-accent md:mt-24 md:px-14 md:py-16">
          <span aria-hidden className="absolute -top-16 -right-10 size-56 rounded-full bg-sun md:size-72" />
          <span aria-hidden className="absolute -right-6 -bottom-24 size-44 rounded-full bg-peach md:size-60" />
          <div className="relative grid items-end gap-8 md:grid-cols-[1fr_auto]">
            <div className="max-w-xl space-y-4">
              <h2 className="text-[2rem] leading-tight font-semibold tracking-tight text-on-accent md:text-[3.25rem]">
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
      <div className="mt-14 grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          <Link to="/" className="inline-flex min-h-11 items-center gap-2">
            <Logo size="sm" />
            <span className="font-heading text-lg font-bold text-heading">{t('app.name')}</span>
          </Link>
          <p className="max-w-xs text-ink-2">{t('site.footer.tagline')}</p>
        </div>
        <nav aria-label={t('site.footer.product')} className="space-y-2">
          <h2 className="text-sm font-semibold text-ink">{t('site.footer.product')}</h2>
          <ul>
            <li>
              <a href="/#features" className={linkClass}>
                {t('site.nav.features')}
              </a>
            </li>
            <li>
              <a href="/#how" className={linkClass}>
                {t('site.nav.how')}
              </a>
            </li>
            <li>
              <Link to="/pricing" className={linkClass}>
                {t('site.nav.pricing')}
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-label={t('site.footer.company')} className="space-y-2">
          <h2 className="text-sm font-semibold text-ink">{t('site.footer.company')}</h2>
          <ul>
            <li>
              <Link to="/contact" className={linkClass}>
                {t('site.nav.contact')}
              </Link>
            </li>
            <li>
              <Link to="/privacy" className={linkClass}>
                {t('legal.privacy')}
              </Link>
            </li>
            <li>
              <Link to="/terms" className={linkClass}>
                {t('legal.terms')}
              </Link>
            </li>
          </ul>
        </nav>
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-ink">{t('site.footer.prefs')}</h2>
          <div className="flex items-center gap-2">
            <LanguageToggle className="w-[150px]! shrink-0" />
            <ThemeToggle />
          </div>
        </div>
      </div>
      <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6 text-sm text-ink-2 sm:flex-row sm:items-center sm:justify-between">
        <p>
          © {year} {t('app.name')} · {t('legal.notADoctor')}
        </p>
        <a href="#top" className="inline-flex min-h-11 items-center gap-2 font-medium text-ink">
          {t('site.footer.top')}
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-primary text-on-primary">
            <ArrowUp size={16} aria-hidden />
          </span>
        </a>
      </div>
    </footer>
  )
}
