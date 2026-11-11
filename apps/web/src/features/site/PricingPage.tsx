import type { PublicPlanDto } from '@jotno/shared/types/site'
import { CircleDollarSign, ClipboardCheck, Smartphone } from 'lucide-react'
import { type CSSProperties, useState } from 'react'
import { SiteShell } from '~/components/public/SiteShell'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { Faq } from './Faq'
import { PlusPitch } from './PlusPitch'
import { type Billing, monthsSaved, PlanGrid } from './PricingCards'
import { Eyebrow, SectionHead } from './SectionHead'

const PAY_STEPS = [
  { key: 'pick', icon: Smartphone, tone: 'bg-lilac' },
  { key: 'send', icon: CircleDollarSign, tone: 'bg-sun' },
  { key: 'trx', icon: ClipboardCheck, tone: 'bg-peach' },
] as const

export function PricingPage({ plans }: { plans: PublicPlanDto[] }) {
  const t = useT()
  const [billing, setBilling] = useState<Billing>('month')
  const bestSaving = Math.max(0, ...plans.map(monthsSaved))
  return (
    <SiteShell>
      <section className="mx-auto max-w-7xl px-4 pt-12 md:px-6 md:pt-20">
        <div className="mx-auto max-w-3xl space-y-5 text-center">
          <div className="animate-enter">
            <Eyebrow>{t('site.nav.pricing')}</Eyebrow>
          </div>
          <h1
            className="animate-enter text-[2.25rem] leading-[1.1] font-semibold tracking-tight text-heading md:text-[3.75rem]"
            style={{ '--i': 1 } as CSSProperties}
          >
            {t('site.pricing.title')}
          </h1>
          <p className="animate-enter text-md text-ink-2 md:text-lg" style={{ '--i': 2 } as CSSProperties}>
            {t('site.pricing.sub')}
          </p>
          <div className="animate-enter mx-auto w-fit space-y-2" style={{ '--i': 3 } as CSSProperties}>
            <SegmentedControl<Billing>
              label={t('site.pricing.billing')}
              value={billing}
              onChange={setBilling}
              segments={[
                { value: 'month', label: t('site.pricing.monthly') },
                { value: 'year', label: t('site.pricing.yearly') },
              ]}
            />
            {bestSaving > 0 ? (
              <p className="text-sm font-medium text-success-ink">{t('site.pricing.saveMonths', { n: bestSaving })}</p>
            ) : null}
          </div>
        </div>
        <PlanGrid plans={plans} billing={billing} />
      </section>

      <PlusPitch plans={plans} />

      <section aria-labelledby="pay-title" className="mx-auto max-w-7xl px-4 py-20 md:px-6 md:py-28">
        <SectionHead
          id="pay-title"
          eyebrow={t('site.pay.eyebrow')}
          title={t('site.pay.title')}
          sub={t('site.pay.sub')}
        />
        <ol className="mt-12 grid gap-4 md:grid-cols-3">
          {PAY_STEPS.map(({ key, icon: Icon, tone }, i) => (
            <li
              key={key}
              className={cn('reveal space-y-4 rounded-panel p-7 text-on-accent', tone)}
              style={{ '--i': i } as CSSProperties}
            >
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-surface/80">
                <Icon size={22} aria-hidden />
              </span>
              <h3 className="text-lg font-semibold">{t(`site.pay.${key}.title`)}</h3>
              <p className="text-on-accent/80">{t(`site.pay.${key}.body`)}</p>
            </li>
          ))}
        </ol>
        <p className="reveal mx-auto mt-8 max-w-2xl text-center text-ink-2">{t('site.pay.note')}</p>
      </section>

      <section aria-labelledby="faq-title" className="mx-auto max-w-4xl px-4 md:px-6">
        <SectionHead id="faq-title" eyebrow={t('site.faq.eyebrow')} title={t('site.faq.title')} />
        <div className="mt-10">
          <Faq keys={['pay', 'members', 'safe', 'offline']} />
        </div>
      </section>
    </SiteShell>
  )
}
