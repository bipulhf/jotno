import { Link } from '@tanstack/react-router'
import { ArrowRight, Check } from 'lucide-react'
import type { CSSProperties } from 'react'
import { buttonClass } from '~/components/ui/Button'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { DemoSlot } from './DemoSlot'

const TRUST = ['lang', 'private', 'offline'] as const
const loadScan = () => import('./demos/ScanDemo')

/** Landing hero: the message and actions, beside a phone reading a prescription into the app. */
export function Hero() {
  const t = useT()
  return (
    // The phone stands on the band's bottom edge: the stage's crop is the band's edge, not a line mid-page
    // pulled up under the see-through site bar, so the band starts at the top of the screen
    <section className="relative -mt-[calc(4rem+env(safe-area-inset-top))] overflow-hidden bg-tint pt-[calc(4rem+env(safe-area-inset-top))]">
      <div className="mx-auto grid max-w-7xl items-end gap-10 px-4 pt-8 md:px-6 md:pt-14 lg:grid-cols-[minmax(0,1fr)_560px] lg:gap-12 lg:pt-12">
        <div className="space-y-7 self-center text-center lg:pb-12 lg:text-left">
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
          <p className="animate-enter text-sm text-ink-2 md:hidden" style={{ '--i': 3 } as CSSProperties}>
            {t('auth.signup.haveAccount')}{' '}
            <Link
              to="/login"
              className="inline-flex min-h-11 min-w-11 items-center justify-center font-semibold text-ink underline underline-offset-4"
            >
              {t('site.nav.login')}
            </Link>
          </p>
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
        <DemoSlot
          eager
          load={loadScan}
          className="aspect-[358/560] max-h-[560px] max-w-[560px] @min-[520px]:aspect-[560/600] @min-[520px]:max-h-[600px]"
        />
      </div>
    </section>
  )
}
