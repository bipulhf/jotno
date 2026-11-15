import type { CSSProperties } from 'react'
import { useT } from '~/i18n/context'
import { SectionHead } from '../SectionHead'

const STEPS = ['open', 'snap', 'ask'] as const

/** Three steps to start, side by side on wide screens and stacked on a phone. */
export function HowItWorks() {
  const t = useT()
  return (
    <section id="how" aria-labelledby="how-title" className="scroll-mt-24 bg-sunken py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <SectionHead
          id="how-title"
          eyebrow={t('site.how.eyebrow')}
          title={t('site.how.title')}
          sub={t('site.how.sub')}
        />
        <ol className="mt-12 grid gap-4 md:grid-cols-3">
          {STEPS.map((k, i) => (
            <li
              key={k}
              className="reveal space-y-3 rounded-sheet bg-surface p-6 shadow-soft"
              style={{ '--i': i } as CSSProperties}
            >
              <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary font-heading font-semibold text-on-primary">
                {t(`site.how.${k}.n`)}
              </span>
              <p className="text-lg font-semibold text-ink">{t(`site.how.${k}.title`)}</p>
              <p className="text-ink-2">{t(`site.how.${k}.body`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
