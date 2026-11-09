import { Link } from '@tanstack/react-router'
import { Bell, Camera, Lock, MessageCircleQuestion } from 'lucide-react'
import { PublicShell } from '~/components/public/PublicShell'
import { MemberTab } from '~/components/ui/MemberTab'
import { useI18n } from '~/i18n/context'

const BENEFITS = [
  { key: 'scan', icon: Camera },
  { key: 'ask', icon: MessageCircleQuestion },
  { key: 'remind', icon: Bell },
] as const

/** Static, hand-built preview of the Home screen (no images → fast LCP). */
function PhoneMock() {
  const { t } = useI18n()
  const rows = [
    { c: 3, title: t('landing.mock.r1'), meta: t('landing.mock.m1') },
    { c: 0, title: t('landing.mock.r2'), meta: t('landing.mock.m2') },
    { c: 2, title: t('landing.mock.r3'), meta: t('landing.mock.m3') },
  ]
  return (
    <div
      aria-hidden
      className="mx-auto w-full max-w-[300px] rounded-[36px] border-[10px] border-ink bg-bg p-3 shadow-float"
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <span className="font-heading text-md font-semibold">{t('landing.mock.greeting')}</span>
        <span className="size-7 rounded-full bg-[var(--jt-m1-bg)]" />
      </div>
      <div className="mb-3 flex gap-2 px-1">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="size-9 rounded-full ring-2 ring-surface"
            style={{ background: `var(--jt-m${i + 1}-bg)` }}
          />
        ))}
      </div>
      <div className="mb-3 rounded-card border border-amber/40 bg-amber-bg p-3 text-sm font-semibold text-amber">
        {t('landing.mock.review')}
      </div>
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.title} className="relative overflow-hidden rounded-card border border-line bg-surface p-3 pl-4">
            <MemberTab colorIndex={r.c} />
            <p className="text-sm font-semibold">{r.title}</p>
            <p className="text-sm text-ink-2">{r.meta}</p>
          </div>
        ))}
      </div>
    </div>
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
        <PhoneMock />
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
