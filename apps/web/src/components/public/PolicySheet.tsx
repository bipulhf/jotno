import { Link } from '@tanstack/react-router'
import { Sheet } from '~/components/ui/Sheet'
import { useT } from '~/i18n/context'

/** Short policy summary in a sheet, with a link to the full page. */
export function PolicySheet({ kind, onClose }: { kind: null | 'terms' | 'privacy'; onClose: () => void }) {
  const t = useT()
  const title = kind === 'terms' ? t('legal.terms') : t('legal.privacy')
  return (
    <Sheet open={kind !== null} onOpenChange={(o) => !o && onClose()} title={kind ? title : t('legal.privacy')}>
      <div className="space-y-3 text-ink">
        {(kind === 'terms' ? ['t1', 't2', 't3', 't4'] : ['p1', 'p2', 'p3', 'p4', 'p5']).map((k) => (
          <p key={k}>{t(`legal.summary.${k}`)}</p>
        ))}
        <Link
          to={kind === 'terms' ? '/terms' : '/privacy'}
          target="_blank"
          className="inline-flex min-h-11 items-center font-semibold text-primary underline"
        >
          {t('legal.readFull')}
        </Link>
      </div>
    </Sheet>
  )
}
