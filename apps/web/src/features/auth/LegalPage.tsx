import { formatDate } from '@jotno/shared/format'
import { SiteShell } from '~/components/public/SiteShell'
import { useI18n } from '~/i18n/context'

// DRAFT — review with a lawyer before public launch (01 §15).
const SECTIONS = { privacy: 10, terms: 7 } as const
const UPDATED = '2026-11-10'

/** Privacy policy and terms (01 §15): short sections in plain language, Bangla and English. */
export function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const { t, locale } = useI18n()
  const doc = kind === 'terms' ? 'termsDoc' : 'privacyDoc'
  return (
    <SiteShell cta={false}>
      <div className="mx-auto max-w-3xl space-y-6 px-4 pt-12 md:pt-20">
        <h1 className="animate-enter text-[2.25rem] leading-[1.1] font-semibold tracking-tight text-heading md:text-[3.25rem]">
          {kind === 'terms' ? t('legal.terms') : t('legal.privacy')}
        </h1>
        {kind === 'terms' ? (
          <p role="note" className="rounded-input bg-amber-bg p-3 text-sm font-medium text-amber">
            {t('legal.draft')}
          </p>
        ) : null}
        {Array.from({ length: SECTIONS[kind] }, (_, i) => `s${i + 1}`).map((s) => (
          <section key={s} className="reveal space-y-1.5 rounded-sheet border border-line bg-surface p-5 md:p-6">
            <h2 className="font-heading text-md font-semibold">{t(`legal.${doc}.${s}.title`)}</h2>
            <p className="text-ink">{t(`legal.${doc}.${s}.body`)}</p>
          </section>
        ))}
        <p className="text-ink-2">{t('legal.notADoctor')}</p>
        <p className="text-sm text-ink-2">{t('legal.updated', { date: formatDate(UPDATED, locale) })}</p>
      </div>
    </SiteShell>
  )
}
