import { EyeOff, KeyRound, Link2, QrCode } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useT } from '~/i18n/context'

const ITEMS = [
  { key: 'private', icon: EyeOff },
  { key: 'links', icon: Link2 },
  { key: 'qr', icon: QrCode },
  { key: 'lock', icon: KeyRound },
] as const

/** A dark band: what keeps records private, in four short points. */
export function PrivacyBand() {
  const t = useT()
  return (
    <section aria-labelledby="privacy-title" className="mx-auto max-w-7xl px-4 py-20 md:px-6 md:py-28">
      <div className="reveal relative overflow-hidden rounded-panel bg-primary px-6 py-12 text-on-primary md:px-14 md:py-16">
        <span
          aria-hidden
          className="animate-drift absolute -top-24 -right-20 size-72 rounded-full bg-violet/40 blur-3xl"
        />
        <div className="relative grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div className="space-y-4">
            <span className="inline-flex min-h-8 items-center rounded-full border border-on-primary/25 px-3.5 text-sm font-semibold">
              {t('site.privacy.eyebrow')}
            </span>
            <h2
              id="privacy-title"
              className="text-[2rem] leading-[1.15] font-semibold tracking-tight text-on-primary md:text-[2.75rem]"
            >
              {t('site.privacy.title')}
            </h2>
            <p className="text-md opacity-80">{t('landing.privacy')}</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {ITEMS.map(({ key, icon: Icon }, i) => (
              <li
                key={key}
                className="reveal space-y-3 rounded-sheet border border-on-primary/15 bg-on-primary/5 p-5"
                style={{ '--i': i } as CSSProperties}
              >
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-on-primary/10">
                  <Icon size={20} aria-hidden />
                </span>
                <p className="text-lg font-semibold">{t(`site.privacy.${key}.value`)}</p>
                <p className="text-sm opacity-80">{t(`site.privacy.${key}.label`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
