import { Download, EyeOff, ShieldCheck } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useT } from '~/i18n/context'

const ITEMS = [
  { key: 'private', icon: EyeOff },
  { key: 'admin', icon: ShieldCheck },
  { key: 'export', icon: Download },
] as const

/** A dark band: who can see the records, in three short points. */
export function PrivacyBand() {
  const t = useT()
  return (
    <section aria-labelledby="privacy-title" className="mx-auto max-w-7xl px-4 py-16 md:px-6 md:py-24">
      <div className="reveal rounded-panel bg-primary px-6 py-12 text-on-primary md:px-14 md:py-16 dark:border dark:border-line dark:bg-surface dark:text-ink">
        <div className="max-w-2xl space-y-4">
          <span className="inline-flex min-h-8 items-center rounded-full border border-on-primary/25 px-3.5 text-sm font-semibold dark:border-line">
            {t('site.privacy.eyebrow')}
          </span>
          <h2
            id="privacy-title"
            className="text-[2rem] leading-[1.15] font-semibold tracking-tight text-on-primary md:text-[2.75rem] dark:text-heading"
          >
            {t('site.privacy.title')}
          </h2>
          <p className="text-md opacity-80">{t('landing.privacy')}</p>
        </div>
        <ul className="mt-10 grid gap-8 border-t border-on-primary/15 pt-10 dark:border-line md:grid-cols-3 md:gap-10">
          {ITEMS.map(({ key, icon: Icon }, i) => (
            <li key={key} className="reveal space-y-3" style={{ '--i': i } as CSSProperties}>
              <Icon size={24} aria-hidden />
              <p className="text-lg font-semibold">{t(`site.privacy.${key}.value`)}</p>
              <p className="opacity-80">{t(`site.privacy.${key}.label`)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
