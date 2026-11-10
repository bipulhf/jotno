import type { PublicPlanDto } from '@jotno/shared/types/site'
import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { SiteShell } from '~/components/public/SiteShell'
import { useT } from '~/i18n/context'
import { Faq } from './Faq'
import { Bento } from './landing/Bento'
import { Hero } from './landing/Hero'
import { HowItWorks } from './landing/HowItWorks'
import { PrivacyBand } from './landing/PrivacyBand'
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

export function LandingPage({ plans }: { plans: PublicPlanDto[] }) {
  const t = useT()
  return (
    <SiteShell>
      <Hero />

      {/* what Jotno keeps */}
      <section className="border-y border-line bg-surface py-5" aria-label={t('site.marquee.label')}>
        <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]">
          <ul className="animate-marquee flex shrink-0 gap-10 pr-10">
            {[...MARQUEE, ...MARQUEE].map((k, i) => (
              <li
                key={`${k}-${i < MARQUEE.length ? 'a' : 'b'}`}
                aria-hidden={i >= MARQUEE.length || undefined}
                className="flex items-center gap-10 font-heading text-lg font-semibold whitespace-nowrap text-ink-2"
              >
                {t(`site.marquee.${k}`)}
                <span aria-hidden className="size-1.5 rounded-full bg-line-strong" />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Bento />
      <HowItWorks />
      <PrivacyBand />

      <section aria-labelledby="pricing-title" className="mx-auto max-w-7xl px-4 md:px-6">
        <SectionHead
          id="pricing-title"
          eyebrow={t('site.nav.pricing')}
          title={t('site.pricingPreview.title')}
          sub={t('site.pricingPreview.sub')}
        />
        <PricingPreview plans={plans} />
      </section>

      <section
        aria-labelledby="faq-title"
        className="mx-auto grid max-w-7xl gap-10 px-4 pt-20 md:px-6 md:pt-28 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16"
      >
        <div className="reveal space-y-4 lg:sticky lg:top-28 lg:self-start">
          <Eyebrow>{t('site.faq.eyebrow')}</Eyebrow>
          <h2
            id="faq-title"
            className="text-[2rem] leading-[1.15] font-semibold tracking-tight text-heading md:text-[2.75rem]"
          >
            {t('site.faq.title')}
          </h2>
          <p className="text-ink-2">{t('site.faq.more')}</p>
          <Link
            to="/contact"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full font-semibold text-ink underline-offset-4 hover:underline"
          >
            {t('site.nav.contact')}
            <ArrowRight size={18} aria-hidden />
          </Link>
        </div>
        <Faq />
      </section>
    </SiteShell>
  )
}
