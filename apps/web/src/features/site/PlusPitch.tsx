import { formatBytes, formatNumber } from '@jotno/shared/format'
import { quotaPeriod } from '@jotno/shared/plan-limits'
import type { PublicPlanDto } from '@jotno/shared/types/site'
import { Link } from '@tanstack/react-router'
import { ArrowRight, CalendarSync, HardDrive, UsersRound } from 'lucide-react'
import type { CSSProperties } from 'react'
import { buttonClass } from '~/components/ui/Button'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { SectionHead } from './SectionHead'

const REASONS = [
  { key: 'monthly', icon: CalendarSync, tone: 'bg-sun' },
  { key: 'space', icon: HardDrive, tone: 'bg-peach' },
  { key: 'family', icon: UsersRound, tone: 'bg-lime' },
] as const

/**
 * The case for the paid plan on the pricing page: three reasons, then Free and Plus side by side on the things that
 * differ (only the plans' real limits, read from the plans themselves).
 */
export function PlusPitch({ plans }: { plans: PublicPlanDto[] }) {
  const { t, locale } = useI18n()
  const free = plans.find((p) => p.priceMonthBdt <= 0)
  const plus = plans.find((p) => p.priceMonthBdt > 0)
  if (!free || !plus) return null
  const name = (p: PublicPlanDto) => (locale === 'bn' ? p.nameBn : p.nameEn)
  const allowance = (p: PublicPlanDto, n: number) =>
    t(quotaPeriod(p.limits) === 'lifetime' ? 'site.pricing.compare.total' : 'site.pricing.compare.everyMonth', { n })
  const size = (p: PublicPlanDto) => formatBytes(p.limits.storage_mb * 1024 * 1024, locale)
  const rows = [
    {
      key: 'documents',
      free: allowance(free, free.limits.ai_uploads_month),
      plus: allowance(plus, plus.limits.ai_uploads_month),
    },
    {
      key: 'questions',
      free: allowance(free, free.limits.ai_questions_month),
      plus: allowance(plus, plus.limits.ai_questions_month),
    },
    { key: 'storage', free: size(free), plus: size(plus) },
    {
      key: 'members',
      free: formatNumber(free.limits.members, locale),
      plus: formatNumber(plus.limits.members, locale),
    },
  ] as const
  return (
    <section aria-labelledby="plus-title" className="mx-auto max-w-7xl px-4 pt-20 md:px-6 md:pt-28">
      <SectionHead
        id="plus-title"
        eyebrow={name(plus)}
        title={t('site.pricing.why.title', { plan: name(plus) })}
        sub={t('site.pricing.why.sub')}
      />
      <ul className="mt-12 grid gap-4 md:grid-cols-3">
        {REASONS.map(({ key, icon: Icon, tone }, i) => (
          <li
            key={key}
            className={cn('reveal space-y-4 rounded-panel p-7 text-on-accent', tone)}
            style={{ '--i': i } as CSSProperties}
          >
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-surface/80">
              <Icon size={22} aria-hidden />
            </span>
            <h3 className="text-lg font-semibold">{t(`site.pricing.why.${key}.title`)}</h3>
            <p className="text-on-accent/80">
              {t(`site.pricing.why.${key}.body`, {
                n: plus.limits.ai_uploads_month,
                q: plus.limits.ai_questions_month,
                size: size(plus),
                members: plus.limits.members,
              })}
            </p>
          </li>
        ))}
      </ul>

      <div className="reveal mx-auto mt-14 max-w-3xl overflow-hidden rounded-panel border border-line bg-surface">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">{t('site.pricing.compare.caption')}</caption>
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="w-[38%] p-4 text-sm font-medium text-ink-2 md:p-5">
                {t('site.pricing.compare.what')}
              </th>
              <th scope="col" className="p-4 text-sm font-semibold text-ink-2 md:p-5">
                {name(free)}
              </th>
              <th scope="col" className="bg-lilac/60 p-4 text-sm font-semibold text-on-accent md:p-5">
                {name(plus)}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-b border-line last:border-0">
                <th scope="row" className="p-4 font-medium text-ink md:p-5">
                  {t(`site.pricing.compare.${r.key}`)}
                </th>
                <td className="p-4 text-ink-2 tabular md:p-5">{r.free}</td>
                <td className="bg-lilac/60 p-4 font-semibold text-on-accent tabular md:p-5">{r.plus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="reveal mt-8 text-center">
        <Link to="/signup" className={buttonClass('primary')}>
          {t('site.pricing.choose', { plan: name(plus) })}
          <ArrowRight size={18} aria-hidden />
        </Link>
      </div>
    </section>
  )
}
