import { Link } from '@tanstack/react-router'
import { Bell, Camera, Lock, MessageCircleQuestion } from 'lucide-react'
import { PublicShell } from '~/components/public/PublicShell'
import { useI18n } from '~/i18n/context'

const BENEFITS = [
  { key: 'scan', icon: Camera },
  { key: 'ask', icon: MessageCircleQuestion },
  { key: 'remind', icon: Bell },
] as const

/** Real screens from the app (scripts/landing-shots.ts), in a phone frame; small WebP, loaded lazily. */
function PhoneShot({ name, className }: { name: 'home' | 'ask'; className?: string }) {
  const { t, locale } = useI18n()
  return (
    <figure
      className={`mx-auto w-full max-w-[280px] overflow-hidden rounded-[32px] border-[8px] border-ink bg-bg shadow-float ${className ?? ''}`}
    >
      <img
        src={`/shots/${name}-${locale}.webp`}
        alt={t(`landing.shot.${name}`)}
        width={600}
        height={1267}
        loading="lazy"
        decoding="async"
        className="block h-auto w-full"
      />
    </figure>
  )
}

export function LandingPage() {
  const { t } = useI18n()
  return (
    <PublicShell wide>
      <section className="grid items-center gap-10 py-6 md:grid-cols-2 md:py-12">
        <div className="space-y-5">
          <h1 className="text-2xl font-semibold text-heading md:text-[2.5rem] md:leading-tight">
            {t('landing.headline')}
          </h1>
          <p className="text-md text-ink-2">{t('landing.sub')}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              to="/signup"
              className="press inline-flex min-h-12 items-center justify-center rounded-input bg-primary px-6 font-semibold text-on-primary"
            >
              {t('landing.cta')}
            </Link>
            <Link
              to="/login"
              className="press inline-flex min-h-12 items-center justify-center rounded-input border-2 border-primary px-6 font-semibold text-primary"
            >
              {t('auth.login.action')}
            </Link>
          </div>
        </div>
        <div className="flex items-start justify-center gap-4">
          <PhoneShot name="home" />
          <PhoneShot name="ask" className="hidden lg:block lg:mt-12" />
        </div>
      </section>
      <section aria-labelledby="benefits" className="space-y-3 py-6">
        <h2 id="benefits" className="sr-only">
          {t('landing.benefitsTitle')}
        </h2>
        <ul className="grid gap-3 md:grid-cols-3">
          {BENEFITS.map(({ key, icon: Icon }) => (
            <li key={key} className="flex gap-3 rounded-card border border-line bg-surface p-4">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-card bg-tint text-primary">
                <Icon size={22} aria-hidden />
              </span>
              <span>
                <span className="block font-semibold">{t(`landing.benefit.${key}.title`)}</span>
                <span className="block text-ink-2">{t(`landing.benefit.${key}.body`)}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex gap-3 rounded-card bg-tint p-4">
        <Lock size={22} aria-hidden className="mt-0.5 shrink-0 text-primary" />
        <p className="text-ink">{t('landing.privacy')}</p>
      </section>
      <footer className="mt-10 flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-4 text-ink-2">
        <Link to="/privacy" className="inline-flex min-h-11 items-center underline">
          {t('legal.privacy')}
        </Link>
        <Link to="/terms" className="inline-flex min-h-11 items-center underline">
          {t('legal.terms')}
        </Link>
        <p className="inline-flex min-h-11 items-center">{t('legal.notADoctor')}</p>
      </footer>
    </PublicShell>
  )
}

/** First launch: two huge buttons. Works without JavaScript (plain links set the cookie). */
export function LanguagePick() {
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-4 text-center"
    >
      <img src="/icons/logo-192.webp" alt="" width={100} height={120} className="h-28 w-auto" />
      <h1 className="text-xl font-semibold">
        <span lang="bn">ভাষা বেছে নিন</span>
        <span className="mx-2 text-ink-3" aria-hidden>
          ·
        </span>
        <span lang="en">Choose your language</span>
      </h1>
      <div className="grid w-full gap-3">
        <a
          href="/lang/bn?next=/"
          lang="bn"
          className="press flex min-h-20 items-center justify-center rounded-card bg-primary font-heading text-2xl font-semibold text-on-primary"
        >
          বাংলা
        </a>
        <a
          href="/lang/en?next=/"
          lang="en"
          className="press flex min-h-20 items-center justify-center rounded-card border-2 border-primary bg-surface font-heading text-2xl font-semibold text-primary"
        >
          English
        </a>
      </div>
    </main>
  )
}
