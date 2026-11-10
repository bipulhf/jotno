import { Users } from 'lucide-react'
import { type CSSProperties, useState } from 'react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { AskMock, ScanMock } from '../Mocks'
import { Eyebrow } from '../SectionHead'
import { useAutoCycle } from './use-auto-cycle'

const STEPS = ['open', 'snap', 'ask'] as const
const STEP_MS = 5000

function FamilyVisual() {
  const t = useT()
  const members = ['ammu', 'abbu', 'nusrat', 'ayaan'] as const
  return (
    <div aria-hidden className="mx-auto w-full max-w-md space-y-3 rounded-sheet bg-surface p-5 shadow-float">
      <p className="flex items-center gap-2 font-heading text-lg font-semibold text-ink">
        <Users size={20} /> {t('site.how.familyTitle')}
      </p>
      {members.map((m, i) => (
        <div
          key={m}
          className="animate-slide-down flex items-center gap-3 rounded-card border border-line p-3"
          style={{ '--i': i } as CSSProperties}
        >
          <span
            className={cn(
              'inline-flex size-10 items-center justify-center rounded-full font-semibold text-on-accent',
              ['bg-sun', 'bg-lilac', 'bg-peach', 'bg-lime'][i],
            )}
          >
            {t(`site.mock.member.${m}`).slice(0, 1)}
          </span>
          <span className="font-medium text-ink">{t(`site.mock.member.${m}`)}</span>
        </div>
      ))}
    </div>
  )
}

/** Three steps that advance on their own (or on a tap), with the matching picture beside them. */
export function HowItWorks() {
  const t = useT()
  const [paused, setPaused] = useState(false)
  const [step, setStep] = useAutoCycle(STEPS.length, STEP_MS, paused)
  return (
    <section id="how" data-autoplay aria-labelledby="how-title" className="scroll-mt-24 bg-sunken py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 md:px-6 lg:grid-cols-2 lg:gap-16">
        <div className="space-y-8">
          <div className="reveal space-y-4">
            <Eyebrow>{t('site.how.eyebrow')}</Eyebrow>
            <h2
              id="how-title"
              className="text-[2rem] leading-[1.15] font-semibold tracking-tight text-heading md:text-[2.75rem]"
            >
              {t('site.how.title')}
            </h2>
            <p className="text-md text-ink-2">{t('site.how.sub')}</p>
          </div>
          <ol className="space-y-3" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
            {STEPS.map((k, i) => {
              const on = i === step
              return (
                <li key={k}>
                  <button
                    type="button"
                    aria-current={on ? 'step' : undefined}
                    onClick={() => setStep(i)}
                    className={cn(
                      'relative flex w-full gap-4 overflow-hidden rounded-sheet border p-5 text-left transition-all duration-300',
                      on
                        ? 'border-transparent bg-surface shadow-float'
                        : 'border-line/70 bg-transparent hover:bg-surface/60',
                    )}
                  >
                    <span
                      className={cn(
                        'inline-flex size-10 shrink-0 items-center justify-center rounded-full font-heading font-semibold transition-colors',
                        on ? 'bg-primary text-on-primary' : 'bg-surface text-ink-2',
                      )}
                    >
                      {t(`site.how.${k}.n`)}
                    </span>
                    <span className="min-w-0 space-y-1">
                      <span className="block text-lg font-semibold text-ink">{t(`site.how.${k}.title`)}</span>
                      <span className={cn('block text-ink-2', !on && 'line-clamp-1')}>{t(`site.how.${k}.body`)}</span>
                    </span>
                    {on && !paused ? (
                      <span
                        key={step}
                        aria-hidden
                        className="animate-progress absolute inset-x-0 bottom-0 h-1 bg-lilac"
                        style={{ '--jt-progress-ms': `${STEP_MS}ms` } as CSSProperties}
                      />
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
        <div className="relative flex min-h-[460px] items-center justify-center rounded-panel bg-lilac p-6 md:p-10">
          <span aria-hidden className="absolute -top-10 -right-6 size-40 rounded-full bg-sun/80" />
          <div key={step} className="animate-pop relative w-full">
            {step === 0 ? <FamilyVisual /> : step === 1 ? <ScanMock /> : <AskMock />}
          </div>
        </div>
      </div>
    </section>
  )
}
