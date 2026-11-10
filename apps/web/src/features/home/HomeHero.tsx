import { formatDate } from '@jotno/shared/format'
import { Link } from '@tanstack/react-router'
import { Camera, MessageCircleQuestion, ShoppingBag } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useAddSheet } from '~/components/shell/add-sheet-context'
import { useI18n } from '~/i18n/context'

const tile =
  'hover-lift flex min-h-24 flex-col justify-between gap-3 rounded-sheet p-4 text-left text-on-accent md:min-h-28'

/** Home's welcome panel: today's date, a line about the family, and the three most-used actions. */
export function HomeHero({ greeting, familyName }: { greeting: string; familyName: string }) {
  const { t, locale } = useI18n()
  const add = useAddSheet()
  return (
    <section
      aria-labelledby="home-hero"
      className="animate-enter relative overflow-hidden rounded-panel bg-lilac p-5 text-on-accent md:p-8"
    >
      <span aria-hidden className="absolute -top-20 -right-16 size-56 rounded-full bg-sun/70 md:size-72" />
      <div className="relative space-y-1">
        <p className="text-sm font-medium text-on-accent/75">{formatDate(new Date(), locale, 'long')}</p>
        <h2 id="home-hero" className="text-[1.6rem] leading-tight font-semibold tracking-tight md:text-[2.25rem]">
          {greeting}
        </h2>
        <p className="text-on-accent/80">{t('home.hero.sub', { family: familyName })}</p>
      </div>
      <div className="relative mt-5 grid grid-cols-3 gap-2 md:mt-7 md:gap-3">
        <button type="button" onClick={add.open} className={`${tile} bg-surface`} style={{ '--i': 1 } as CSSProperties}>
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-sun">
            <Camera size={20} aria-hidden />
          </span>
          <span className="text-sm font-semibold md:text-base">{t('home.quick.scan')}</span>
        </button>
        <button type="button" onClick={add.open} className={`${tile} bg-surface`}>
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-peach">
            <ShoppingBag size={20} aria-hidden />
          </span>
          <span className="text-sm font-semibold md:text-base">{t('home.quick.pharmacy')}</span>
        </button>
        <Link to="/app/ask" className={`${tile} bg-surface`}>
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-lime">
            <MessageCircleQuestion size={20} aria-hidden />
          </span>
          <span className="text-sm font-semibold md:text-base">{t('home.quick.ask')}</span>
        </Link>
      </div>
    </section>
  )
}
