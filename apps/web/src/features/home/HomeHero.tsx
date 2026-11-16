import { formatDate } from '@jotno/shared/format'
import { useI18n } from '~/i18n/context'

/** Home's greeting: today's date, hello by name, and the family it is for. Plain on the page. */
export function HomeHero({ greeting, familyName }: { greeting: string; familyName: string }) {
  const { t, locale } = useI18n()
  return (
    <section aria-labelledby="home-hero" className="animate-enter space-y-1">
      <p className="text-sm font-medium text-ink-2">{formatDate(new Date(), locale, 'long')}</p>
      <h2
        id="home-hero"
        className="font-heading text-[1.6rem] leading-tight font-bold tracking-tight text-heading md:text-[2rem]"
      >
        {greeting}
      </h2>
      <p className="text-ink-2">{t('home.hero.sub', { family: familyName })}</p>
    </section>
  )
}
