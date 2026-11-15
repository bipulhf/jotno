import type { ComponentType } from 'react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { Eyebrow } from '../SectionHead'
import { DemoSlot } from './DemoSlot'

type Chapter = { key: 'ask' | 'trend' | 'family'; load: () => Promise<{ default: ComponentType }> }

const CHAPTERS: Chapter[] = [
  { key: 'ask', load: () => import('./demos/AskDemo') },
  { key: 'trend', load: () => import('./demos/TrendDemo') },
  { key: 'family', load: () => import('./demos/RemindDemo') },
]

/** Reserved height of a chapter demo: 358 × 420 in a phone column, 600 × 480 from a 560 px column up. */
const SLOT = 'aspect-[358/420] max-h-[420px] max-w-[600px] @min-[560px]:aspect-[600/480] @min-[560px]:max-h-[480px]'

/** What Jotno does, one feature per row: the copy beside a demo of that feature, sides alternating. */
export function Chapters() {
  const t = useT()
  return (
    <section
      id="features"
      aria-labelledby="features-title"
      className="mx-auto max-w-7xl scroll-mt-24 px-4 py-16 md:px-6 md:py-24"
    >
      <div className="mx-auto max-w-3xl space-y-4 text-center">
        <Eyebrow>{t('site.nav.features')}</Eyebrow>
        <h2
          id="features-title"
          className="text-[2rem] leading-[1.15] font-semibold tracking-tight text-heading md:text-[2.75rem]"
        >
          {t('site.features.title')}
        </h2>
        <p className="text-md text-ink-2 md:text-lg">{t('site.features.sub')}</p>
      </div>
      <div className="mt-14 space-y-16 md:mt-20 md:space-y-24">
        {CHAPTERS.map((c, i) => (
          <article
            key={c.key}
            className={cn(
              'grid items-center gap-8 lg:gap-16',
              i % 2 === 1 ? 'lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]' : 'lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]',
            )}
          >
            <div className={cn('reveal max-w-xl space-y-3', i % 2 === 1 && 'lg:order-2 lg:justify-self-end')}>
              <h3 className="text-xl leading-tight font-semibold tracking-tight text-heading md:text-[2rem] lg:text-[2.5rem]">
                {t(`site.panel.${c.key}.title`)}
              </h3>
              <p className="text-md text-ink-2 md:text-lg">{t(`site.panel.${c.key}.body`)}</p>
            </div>
            <DemoSlot load={c.load} className={SLOT} />
          </article>
        ))}
      </div>
    </section>
  )
}
