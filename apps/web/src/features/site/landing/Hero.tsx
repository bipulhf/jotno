import { Link } from '@tanstack/react-router'
import { ArrowRight, Check } from 'lucide-react'
import type { CSSProperties } from 'react'
import { buttonClass } from '~/components/ui/Button'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { HeroDemo } from './HeroDemo'

const TRUST = ['lang', 'private', 'offline'] as const

/** Landing hero: message and actions on the left, the live phone demo on the right. */
export function Hero() {
  const t = useT()
  return (
    <section className="relative overflow-hidden">
      {/* slow colour shapes behind the hero */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-0">
        <span className="animate-drift absolute -top-32 right-[-10%] size-[520px] rounded-full bg-lilac/70 blur-3xl" />
        <span
          className="animate-drift absolute top-40 right-[22%] size-[340px] rounded-full bg-sun/60 blur-3xl"
          style={{ '--i': 1 } as CSSProperties}
        />
        <span
          className="animate-drift absolute bottom-[-120px] left-[-8%] size-[420px] rounded-full bg-peach/35 blur-3xl"
          style={{ '--i': 2 } as CSSProperties}
        />
      </div>
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pt-10 pb-16 md:px-6 md:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-8 lg:pt-20 lg:pb-24">
        <div className="space-y-7 text-center lg:text-left">
          <h1
            className="animate-enter text-[2.15rem] leading-[1.15] font-semibold tracking-tight text-heading md:text-[3rem] xl:text-[3.6rem]"
            style={{ '--i': 0 } as CSSProperties}
          >
            {t('landing.headline')}
          </h1>
          <p
            className="animate-enter mx-auto max-w-xl text-md text-ink-2 md:text-lg lg:mx-0"
            style={{ '--i': 2 } as CSSProperties}
          >
            {t('landing.sub')}
          </p>
          <div
            className="animate-enter flex flex-col justify-center gap-3 sm:flex-row lg:justify-start"
            style={{ '--i': 3 } as CSSProperties}
          >
            <Link to="/signup" className={cn(buttonClass('primary'), 'w-full sm:w-auto')}>
              {t('landing.cta')}
              <ArrowRight size={18} aria-hidden />
            </Link>
            <a href="#how" className={cn(buttonClass('secondary'), 'w-full sm:w-auto')}>
              {t('landing.seeHow')}
            </a>
          </div>
          <ul
            className="animate-enter flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-ink-2 lg:justify-start"
            style={{ '--i': 4 } as CSSProperties}
          >
            {TRUST.map((k) => (
              <li key={k} className="flex items-center gap-1.5">
                <span className="inline-flex size-5 items-center justify-center rounded-full bg-success-bg text-success-ink">
                  <Check size={12} aria-hidden />
                </span>
                {t(`site.trust.${k}`)}
              </li>
            ))}
          </ul>
        </div>
        <div className="animate-enter relative" style={{ '--i': 2 } as CSSProperties}>
          <HeroDemo />
        </div>
      </div>
    </section>
  )
}
