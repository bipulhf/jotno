import { formatDate } from '@jotno/shared/format'
import { Link } from '@tanstack/react-router'
import { Camera, MessageCircleQuestion, ShoppingBag } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useAddSheet } from '~/components/shell/add-sheet-context'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'

/** Home's welcome panel: today's date, a line about the family, and the three most-used actions. */
export function HomeHero({
  greeting,
  familyName,
  memberId,
  defaultMemberId,
  compact = false,
}: {
  greeting: string
  familyName: string
  memberId?: string | null
  defaultMemberId?: string
  compact?: boolean
}) {
  const { t, locale } = useI18n()
  const add = useAddSheet()
  const tile = cn(
    'hover-lift flex min-w-0 flex-col justify-between rounded-sheet bg-surface text-left text-on-accent shadow-soft/60 ring-1 ring-on-accent/5 md:min-h-28 md:gap-3 md:p-4',
    compact ? 'min-h-22 gap-2 p-2.5 sm:p-3.5' : 'min-h-24 gap-2.5 p-3 sm:p-3.5',
  )
  return (
    <section
      aria-labelledby="home-hero"
      className={cn(
        'animate-enter relative overflow-hidden rounded-panel bg-lilac text-on-accent md:p-8',
        compact ? 'p-4 sm:p-5' : 'p-5',
      )}
    >
      <span aria-hidden className="absolute -top-20 -right-16 size-56 rounded-full bg-sun/70 md:size-72" />
      <span aria-hidden className="absolute -right-8 -bottom-24 size-44 rounded-full bg-peach/35" />
      <div className="relative space-y-1">
        <p className="text-sm font-medium text-on-accent/75">{formatDate(new Date(), locale, 'long')}</p>
        <h2
          id="home-hero"
          className={cn(
            'leading-tight font-semibold tracking-tight md:text-[2.25rem]',
            compact ? 'text-[1.4rem]' : 'text-[1.6rem]',
          )}
        >
          {greeting}
        </h2>
        <p className="text-on-accent/80">{t('home.hero.sub', { family: familyName })}</p>
      </div>
      <div className={cn('relative grid grid-cols-3 gap-2 md:mt-7 md:gap-3', compact ? 'mt-4' : 'mt-5')}>
        <button type="button" onClick={() => add.open(memberId)} className={tile} style={{ '--i': 1 } as CSSProperties}>
          <span className="inline-flex size-9 items-center justify-center rounded-xl bg-sun sm:size-10">
            <Camera size={20} aria-hidden />
          </span>
          <span className="text-[0.8125rem] leading-snug font-semibold break-words sm:text-sm md:text-base">
            {t('home.quick.scan')}
          </span>
        </button>
        <Link to="/app/add/pharmacy" search={defaultMemberId ? { member: defaultMemberId } : {}} className={tile}>
          <span className="inline-flex size-9 items-center justify-center rounded-xl bg-peach sm:size-10">
            <ShoppingBag size={20} aria-hidden />
          </span>
          <span className="text-[0.8125rem] leading-snug font-semibold break-words sm:text-sm md:text-base">
            {t('home.quick.pharmacy')}
          </span>
        </Link>
        <Link to="/app/ask" className={tile}>
          <span className="inline-flex size-9 items-center justify-center rounded-xl bg-lime sm:size-10">
            <MessageCircleQuestion size={20} aria-hidden />
          </span>
          <span className="text-[0.8125rem] leading-snug font-semibold break-words sm:text-sm md:text-base">
            {t('home.quick.ask')}
          </span>
        </Link>
      </div>
    </section>
  )
}
