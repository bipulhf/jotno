import { formatBytes, formatTaka } from '@jotno/shared/format'
import { quotaPeriod } from '@jotno/shared/plan-limits'
import type { PublicPlanDto } from '@jotno/shared/types/site'
import { Link } from '@tanstack/react-router'
import { ArrowRight, Check } from 'lucide-react'
import { buttonClass } from '~/components/ui/Button'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'

export type Billing = 'month' | 'year'

// Free has the emergency QR card; doctor links and app lock come with a paid plan
const FEATURES = {
  free: ['records', 'reminders', 'qr', 'offlineBasic'],
  paid: ['records', 'reminders', 'share', 'offline'],
} as const

/** Months of the monthly price saved by paying for a year at once (0 when there is no saving). */
export function monthsSaved(p: Pick<PublicPlanDto, 'priceMonthBdt' | 'priceYearBdt'>): number {
  if (p.priceMonthBdt <= 0 || p.priceYearBdt <= 0) return 0
  return Math.max(0, Math.floor(12 - p.priceYearBdt / p.priceMonthBdt))
}

/** Plan allowances as card lines, worded for monthly or once-for-life allowances. */
export function limitLines(plan: PublicPlanDto, t: ReturnType<typeof useI18n>['t'], locale: 'bn' | 'en'): string[] {
  const life = quotaPeriod(plan.limits) === 'lifetime'
  return [
    t(life ? 'site.pricing.limit.uploadsLifetime' : 'site.pricing.limit.uploads', { n: plan.limits.ai_uploads_month }),
    t(life ? 'site.pricing.limit.questionsLifetime' : 'site.pricing.limit.questions', {
      n: plan.limits.ai_questions_month,
    }),
    t('site.pricing.limit.storage', { size: formatBytes(plan.limits.storage_mb * 1024 * 1024, locale) }),
    t('site.pricing.limit.members', { n: plan.limits.members }),
  ]
}

/** One plan. A paid plan is the featured one: larger, coloured, first on phones, with its price per day. */
export function PlanCard({ plan, billing }: { plan: PublicPlanDto; billing: Billing }) {
  const { t, locale } = useI18n()
  const free = plan.priceMonthBdt <= 0
  const price = billing === 'year' ? plan.priceYearBdt : plan.priceMonthBdt
  const name = locale === 'bn' ? plan.nameBn : plan.nameEn
  const saved = monthsSaved(plan)
  const featured = !free
  const perDay = Math.ceil(price / (billing === 'year' ? 365 : 30))
  return (
    <article
      className={cn(
        'reveal hover-lift flex flex-col rounded-panel',
        featured
          ? 'order-first bg-lilac p-7 text-on-accent shadow-float ring-1 ring-primary/10 md:order-none md:p-10'
          : 'border border-line bg-surface p-7 md:p-9',
      )}
      aria-labelledby={`plan-${plan.code}`}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 id={`plan-${plan.code}`} className="text-xl font-semibold">
          {name}
        </h3>
        {featured ? (
          <span className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-on-primary">
            {t('site.pricing.featured')}
          </span>
        ) : null}
      </div>
      <p className="mt-6 flex items-baseline gap-1.5">
        <span
          className={cn(
            'font-heading leading-none font-semibold tracking-tight',
            featured ? 'text-[3.5rem] md:text-[4rem]' : 'text-[2.5rem]',
          )}
        >
          {formatTaka(free ? 0 : price, locale)}
        </span>
        <span className="text-current/70">
          {billing === 'year' ? t('site.pricing.perYear') : t('site.pricing.perMonth')}
        </span>
      </p>
      <p className="mt-2 min-h-6 text-sm font-medium text-current/75">
        {free
          ? t('site.pricing.freeNote')
          : billing === 'year' && saved > 0
            ? t('site.pricing.saveMonths', { n: saved })
            : t('site.pricing.paidNote')}
      </p>
      {featured && perDay > 0 ? (
        <p className="mt-1 text-sm font-semibold">{t('site.pricing.perDay', { amount: formatTaka(perDay, locale) })}</p>
      ) : null}
      <ul className="mt-6 space-y-3 border-t border-current/15 pt-6">
        {[
          ...limitLines(plan, t, locale),
          ...FEATURES[free ? 'free' : 'paid'].map((c) => t(`site.pricing.common.${c}`)),
        ].map((line, i) => (
          <li key={line} className="flex gap-3">
            <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
              <Check size={12} aria-hidden />
            </span>
            {/* the allowances are what differ between plans: they lead, in bold on the featured plan */}
            <span className={cn(featured && i < 4 && 'font-semibold')}>{line}</span>
          </li>
        ))}
      </ul>
      <Link
        to="/signup"
        className={cn(buttonClass(featured ? 'primary' : 'secondary', 'md', true), 'mt-8')}
        aria-describedby={`plan-${plan.code}`}
      >
        {free ? t('site.pricing.startFree') : t('site.pricing.choose', { plan: name })}
        <ArrowRight size={18} aria-hidden />
      </Link>
    </article>
  )
}

export function PlanGrid({ plans, billing }: { plans: PublicPlanDto[]; billing: Billing }) {
  const { t } = useI18n()
  if (!plans.length)
    return (
      <p role="status" className="mt-10 rounded-card bg-sunken p-6 text-center text-ink-2">
        {t('site.pricing.unavailable')}
      </p>
    )
  return (
    <div
      className={cn(
        'mt-12 grid gap-6 md:items-center',
        plans.length > 2 ? 'lg:grid-cols-3' : 'md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:mx-auto lg:max-w-5xl',
      )}
    >
      {plans.map((p) => (
        <PlanCard key={p.code} plan={p} billing={billing} />
      ))}
    </div>
  )
}

/** Monthly prices and a link to the full pricing page (landing). */
export function PricingPreview({ plans }: { plans: PublicPlanDto[] }) {
  const { t } = useI18n()
  return (
    <>
      <PlanGrid plans={plans} billing="month" />
      <div className="reveal mt-8 text-center">
        <Link to="/pricing" className={buttonClass('ghost')}>
          {t('site.pricingPreview.all')}
          <ArrowRight size={18} aria-hidden />
        </Link>
      </div>
    </>
  )
}
