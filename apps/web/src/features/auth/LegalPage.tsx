import { PublicShell } from '~/components/public/PublicShell'
import { useT } from '~/i18n/context'

/** DRAFT — review with a lawyer before public launch (full text arrives in phase 9). */
export function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const t = useT()
  const keys = kind === 'terms' ? ['t1', 't2', 't3', 't4'] : ['p1', 'p2', 'p3', 'p4', 'p5']
  return (
    <PublicShell title={kind === 'terms' ? t('legal.terms') : t('legal.privacy')}>
      <div className="space-y-4">
        {keys.map((k) => (
          <p key={k}>{t(`legal.summary.${k}`)}</p>
        ))}
        <p className="text-ink-2">{t('legal.notADoctor')}</p>
      </div>
    </PublicShell>
  )
}
