import { formatDate } from '@jotno/shared/format'
import { useI18n } from '~/i18n/context'

/** Home's greeting: today's date and hello by name. Plain on the page. */
export function HomeHero({ greeting, heading: H = 'h2' }: { greeting: string; heading?: 'h1' | 'h2' }) {
  const { locale } = useI18n()
  return (
    <section aria-labelledby="home-hero" className="space-y-0.5">
      <p className="text-sm font-medium text-ink-2">{formatDate(new Date(), locale, 'long')}</p>
      <H
        id="home-hero"
        className="font-heading text-[1.625rem] leading-tight font-bold tracking-[-0.02em] text-heading lg:text-[2.125rem]"
      >
        {greeting}
      </H>
    </section>
  )
}
