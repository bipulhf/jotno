import { formatDate } from '@jotno/shared/format'
import { PublicShell } from '~/components/public/PublicShell'
import { useI18n } from '~/i18n/context'

// DRAFT — review with a lawyer before public launch (01 §15).
const SECTIONS = { privacy: 10, terms: 7 } as const
const UPDATED = '2026-11-10'

/** Privacy policy and terms (01 §15): short sections in plain language, Bangla and English. */
export function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const { t, locale } = useI18n()
  const doc = kind === 'terms' ? 'termsDoc' : 'privacyDoc'
  return (
    <PublicShell title={kind === 'terms' ? t('legal.terms') : t('legal.privacy')}>
      <div className="space-y-6">
        <p role="note" className="rounded-input bg-amber-bg p-3 text-sm font-medium text-amber">
          {t('legal.draft')}
        </p>
        {Array.from({ length: SECTIONS[kind] }, (_, i) => `s${i + 1}`).map((s) => (
          <section key={s} className="space-y-1.5">
            <h2 className="font-heading text-md font-semibold">{t(`legal.${doc}.${s}.title`)}</h2>
            <p className="text-ink">{t(`legal.${doc}.${s}.body`)}</p>
          </section>
        ))}
        <p className="text-ink-2">{t('legal.notADoctor')}</p>
        <p className="text-sm text-ink-3">{t('legal.updated', { date: formatDate(UPDATED, locale) })}</p>
      </div>
    </PublicShell>
  )
}
