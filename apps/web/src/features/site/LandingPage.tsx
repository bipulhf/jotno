import type { PublicPlanDto } from '@jotno/shared/types/site'
import { Link } from '@tanstack/react-router'
import { ArrowRight, EyeOff, KeyRound, Link2, QrCode } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { SiteShell } from '~/components/public/SiteShell'
import { buttonClass } from '~/components/ui/Button'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { Faq } from './Faq'
import { AskMock, PhoneMock, RemindMock, ScanMock, TrendMock } from './Mocks'
import { PricingPreview } from './PricingCards'
import { Eyebrow, SectionHead } from './SectionHead'

const MARQUEE = [
  'rx',
  'lab',
  'bill',
  'pharmacy',
  'vaccine',
  'reminder',
  'doctorLink',
  'emergency',
  'offline',
  'lock',
] as const

const PANELS = [
  { key: 'scan', tone: 'bg-lilac', mock: <ScanMock /> },
  { key: 'trend', tone: 'bg-sun', mock: <TrendMock /> },
  { key: 'ask', tone: 'bg-peach', mock: <AskMock /> },
  { key: 'family', tone: 'bg-lime', mock: <RemindMock /> },
] as const

const PRIVACY = [
  { key: 'private', icon: EyeOff, tone: 'bg-peach' },
  { key: 'links', icon: Link2, tone: 'bg-sun' },
  { key: 'qr', icon: QrCode, tone: 'bg-lilac' },
  { key: 'lock', icon: KeyRound, tone: 'bg-lime' },
] as const

const STEPS = [
  { n: '01', key: 'open', tone: 'bg-sun' },
  { n: '02', key: 'snap', tone: 'bg-lilac' },
  { n: '03', key: 'ask', tone: 'bg-peach' },
] as const

function FloatCard({
  className,
  tilt,
  i,
  children,
}: {
  className: string
  tilt: number
  i: number
  children: ReactNode
}) {
  return (
    <div
      aria-hidden
      className={cn('animate-float absolute hidden rounded-sheet p-4 text-on-accent shadow-float md:block', className)}
      style={{ '--jt-tilt': `${tilt}deg`, '--i': i } as CSSProperties}
    >
      {children}
    </div>
  )
}

export function LandingPage({ plans }: { plans: PublicPlanDto[] }) {
  const t = useT()
  return (
    <SiteShell>
      {/* hero */}
      <section className="relative mx-auto max-w-7xl overflow-hidden px-4 pt-10 md:px-6 md:pt-20">
        <div className="mx-auto max-w-5xl space-y-6 text-center">
          <div className="animate-enter">
            <Eyebrow>{t('landing.eyebrow')}</Eyebrow>
          </div>
          <h1
            className="animate-enter text-[2.25rem] leading-[1.1] font-semibold tracking-tight text-heading md:text-[3.75rem] lg:text-[4.5rem]"
            style={{ '--i': 1 } as CSSProperties}
          >
            {t('landing.headline')}
          </h1>
          <p
            className="animate-enter mx-auto max-w-2xl text-md text-ink-2 md:text-lg"
            style={{ '--i': 2 } as CSSProperties}
          >
            {t('landing.sub')}
          </p>
          <div
            className="animate-enter flex flex-col items-center justify-center gap-3 sm:flex-row"
            style={{ '--i': 3 } as CSSProperties}
          >
            <Link to="/signup" className={cn(buttonClass('primary'), 'w-full sm:w-auto')}>
              {t('landing.cta')}
              <ArrowRight size={18} aria-hidden />
            </Link>
            <a href="#how" className={cn(buttonClass('secondary'), 'w-full sm:w-auto')}>
              {t('landing.seeHow')}
            </a>
          </div>
        </div>
        <div className="relative mt-14 pb-2 md:mt-20">
          <span
            aria-hidden
            className="absolute inset-x-0 bottom-0 mx-auto h-[420px] w-[680px] max-w-full rounded-t-full border border-line md:h-[520px] md:w-[900px]"
          />
          <span
            aria-hidden
            className="absolute inset-x-0 bottom-0 mx-auto h-60 w-[380px] max-w-full rounded-t-full bg-lilac md:h-80 md:w-[500px]"
          />
          <FloatCard className="top-6 left-[4%] w-56 bg-sun lg:left-[10%]" tilt={-3} i={0}>
            <p className="text-sm font-semibold">{t('site.hero.remindLabel')}</p>
            <p className="mt-1 font-heading text-2xl font-bold">{t('site.hero.remindValue')}</p>
            <p className="text-sm">{t('site.hero.remindMeta')}</p>
          </FloatCard>
          <FloatCard className="top-0 right-[4%] w-56 bg-surface text-ink lg:right-[10%]" tilt={3} i={1}>
            <span className="inline-flex rounded-full bg-lilac px-2.5 py-1 text-xs font-semibold text-on-accent">
              {t('site.hero.linkPill')}
            </span>
            <p className="mt-2 text-sm font-semibold text-ink">{t('site.hero.linkTitle')}</p>
            <p className="text-sm text-ink-2">{t('site.hero.linkMeta')}</p>
          </FloatCard>
          <FloatCard className="right-[8%] bottom-16 w-52 bg-peach lg:right-[16%]" tilt={-4} i={2}>
            <p className="font-heading text-2xl font-bold">{t('site.hero.langValue')}</p>
            <p className="text-sm font-medium">{t('site.hero.langMeta')}</p>
          </FloatCard>
          <FloatCard className="bottom-10 left-[8%] w-52 bg-lime lg:left-[16%]" tilt={2} i={3}>
            <p className="font-heading text-2xl font-bold">{t('site.hero.familyValue')}</p>
            <p className="text-sm font-medium">{t('site.hero.familyMeta')}</p>
          </FloatCard>
          <PhoneMock className="relative" />
        </div>
      </section>

      {/* marquee */}
      <section className="border-y border-line bg-surface py-5" aria-label={t('site.marquee.label')}>
        <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]">
          <ul className="animate-marquee flex shrink-0 gap-10 pr-10">
            {[...MARQUEE, ...MARQUEE].map((k, i) => (
              <li
                key={`${k}-${i < MARQUEE.length ? 'a' : 'b'}`}
                aria-hidden={i >= MARQUEE.length || undefined}
                className="font-heading text-lg font-semibold whitespace-nowrap text-ink-2"
              >
                {t(`site.marquee.${k}`)}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* why */}
      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-20 md:grid-cols-[220px_1fr] md:px-6 md:py-28">
        <div className="reveal">
          <Eyebrow>{t('site.why.eyebrow')}</Eyebrow>
        </div>
        <p className="reveal text-[1.6rem] leading-[1.3] font-medium tracking-tight text-ink md:text-[2.4rem]">
          {t('site.why.body')}
        </p>
      </section>

      {/* features */}
      <section id="features" aria-labelledby="features-title" className="mx-auto max-w-7xl scroll-mt-24 px-4 md:px-6">
        <SectionHead id="features-title" title={t('site.features.title')} sub={t('site.features.sub')} />
        <div className="mt-12 space-y-6 md:mt-16 md:space-y-10">
          {PANELS.map((p, i) => (
            <article
              key={p.key}
              className={cn(
                'reveal grid items-center gap-10 overflow-hidden rounded-panel px-6 py-10 text-on-accent md:grid-cols-2 md:px-14 md:py-16',
                p.tone,
              )}
            >
              <div className={cn('space-y-4', i % 2 === 1 && 'md:order-2')}>
                <Eyebrow>{t(`site.panel.${p.key}.pill`)}</Eyebrow>
                <h3 className="text-[1.75rem] leading-tight font-semibold tracking-tight md:text-[2.5rem]">
                  {t(`site.panel.${p.key}.title`)}
                </h3>
                <p className="max-w-md text-md text-on-accent/80">{t(`site.panel.${p.key}.body`)}</p>
                <Link to="/signup" className={buttonClass('primary', 'sm')}>
                  {t(`site.panel.${p.key}.cta`)}
                  <ArrowRight size={16} aria-hidden />
                </Link>
              </div>
              <div className={cn('py-4', i % 2 === 1 && 'md:order-1')}>{p.mock}</div>
            </article>
          ))}
        </div>
      </section>

      {/* privacy */}
      <section aria-labelledby="privacy-title" className="mx-auto max-w-7xl px-4 py-20 md:px-6 md:py-28">
        <SectionHead id="privacy-title" eyebrow={t('site.privacy.eyebrow')} title={t('site.privacy.title')} />
        <p className="reveal mx-auto mt-5 w-fit rounded-full bg-primary px-4 py-2 text-center text-sm font-semibold text-on-primary">
          {t('landing.privacy')}
        </p>
        <ul className="mt-12 grid border-t border-line sm:grid-cols-2 lg:grid-cols-4">
          {PRIVACY.map(({ key, icon: Icon, tone }, i) => (
            <li
              key={key}
              className={cn(
                'reveal space-y-4 border-b border-line py-8 sm:px-6 lg:border-b-0',
                i > 0 && 'lg:border-l',
                i % 2 === 1 && 'sm:border-l lg:border-l',
              )}
            >
              <span className={cn('inline-flex size-11 items-center justify-center rounded-xl text-on-accent', tone)}>
                <Icon size={20} aria-hidden />
              </span>
              <p className="font-heading text-[2.25rem] leading-none font-semibold tracking-tight text-ink">
                {t(`site.privacy.${key}.value`)}
              </p>
              <p className="text-ink-2">{t(`site.privacy.${key}.label`)}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* how it works */}
      <section
        id="how"
        aria-labelledby="how-title"
        className="mx-auto grid max-w-7xl scroll-mt-24 items-center gap-10 px-4 md:px-6 lg:grid-cols-[0.9fr_1.6fr]"
      >
        <SectionHead
          id="how-title"
          align="start"
          eyebrow={t('site.how.eyebrow')}
          title={t('site.how.title')}
          sub={t('site.how.sub')}
        />
        {/* scrolls sideways on phones, so keyboard users can focus it and scroll with the arrow keys */}
        <ol
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be focusable (WCAG 2.1.1)
          tabIndex={0}
          aria-labelledby="how-title"
          className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0"
        >
          {STEPS.map((s, i) => (
            <li
              key={s.key}
              className={cn(
                'reveal flex min-h-[360px] w-[80%] shrink-0 snap-start flex-col justify-between rounded-panel p-7 text-on-accent md:w-auto',
                s.tone,
              )}
              style={{ '--i': i } as CSSProperties}
            >
              <span className="font-heading text-[4.5rem] leading-none font-semibold tracking-tight">{s.n}</span>
              <div className="space-y-2">
                <h3 className="text-xl font-semibold">{t(`site.how.${s.key}.title`)}</h3>
                <p className="text-on-accent/80">{t(`site.how.${s.key}.body`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* pricing preview */}
      <section aria-labelledby="pricing-title" className="mx-auto max-w-7xl px-4 py-20 md:px-6 md:py-28">
        <SectionHead
          id="pricing-title"
          eyebrow={t('site.nav.pricing')}
          title={t('site.pricingPreview.title')}
          sub={t('site.pricingPreview.sub')}
        />
        <PricingPreview plans={plans} />
      </section>

      {/* faq */}
      <section aria-labelledby="faq-title" className="mx-auto max-w-4xl px-4 md:px-6">
        <SectionHead id="faq-title" eyebrow={t('site.faq.eyebrow')} title={t('site.faq.title')} />
        <Faq />
      </section>
    </SiteShell>
  )
}
