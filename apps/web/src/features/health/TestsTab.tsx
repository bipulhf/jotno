import { localizeDigits } from '@jotno/shared/digits'
import { formatDate } from '@jotno/shared/format'
import { Link } from '@tanstack/react-router'
import { ChevronRight, FlaskConical } from 'lucide-react'
import { GroupedRowsSkeleton } from '~/components/skeletons/AppSkeletons'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { FlagPill } from '~/components/ui/FlagPill'
import { Sparkline } from '~/components/ui/Sparkline'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { labTestLabel } from '../records/record-display'
import { useMemberTests } from './queries'

type Flag = 'high' | 'low' | 'normal' | 'abnormal' | 'unknown'

/** Tests tab (01 §7.2): every test with its latest value, flag, date and a sparkline → trend page. */
export function TestsTab({ memberId }: { memberId: string }) {
  const { t, locale } = useI18n()
  const q = useMemberTests(memberId)
  if (q.isPending) return <GroupedRowsSkeleton groups={2} rows={2} />
  if (q.isError) return <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
  if (!q.data.length)
    return (
      <EmptyState
        icon={<FlaskConical size={28} aria-hidden />}
        title={t('health.tests.emptyTitle')}
        body={t('health.tests.emptyBody')}
      />
    )
  return (
    <ul
      className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface"
      aria-label={t('health.tests.title')}
    >
      {q.data.map((x) => (
        <li key={x.key}>
          <Link
            to="/app/family/$memberId/tests/$testKey"
            params={{ memberId, testKey: x.key }}
            className="press flex min-h-16 items-center gap-2 px-4 py-3 hover:bg-sunken"
          >
            {/* name on its own line, numbers below: long Bangla names never get squeezed */}
            <span className="min-w-0 flex-1 space-y-1">
              <span className="block font-semibold break-words">
                {labTestLabel(x.nameBn ? { en: x.name, bn: x.nameBn } : null, x.name, locale)}
              </span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {x.latest ? (
                  <span className="tabular font-semibold whitespace-nowrap">
                    {localizeDigits(x.latest.valueText, locale)} {x.latest.unit ?? ''}
                  </span>
                ) : null}
                {x.latest && x.latest.flag !== 'unknown' && x.latest.flag !== 'normal' ? (
                  <FlagPill flag={x.latest.flag as Flag} />
                ) : null}
                <Sparkline values={x.spark} className="shrink-0" />
                {x.latest ? (
                  <span className="text-sm whitespace-nowrap text-ink-2">{formatDate(x.latest.date, locale)}</span>
                ) : null}
              </span>
            </span>
            <ChevronRight size={20} aria-hidden className="shrink-0 text-ink-2" />
          </Link>
        </li>
      ))}
    </ul>
  )
}
