import { Link } from '@tanstack/react-router'
import { Camera } from 'lucide-react'
import { RecordRowsSkeleton } from '~/components/skeletons/AppSkeletons'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { RecordRow, RecordRowList, recordRowClass } from '~/components/ui/RecordRow'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { useFamily } from '~/lib/queries'
import { useRecordList } from '~/lib/record-queries'
import { recordRowProps } from '../records/record-display'

/** Records tab: this member's timeline (first page) with a link to the full, filtered Records tab. */
export function MemberRecordsTab({ memberId }: { memberId: string }) {
  const { t, locale } = useI18n()
  const family = useFamily()
  const list = useRecordList({ member: memberId, types: [] })
  const member = family.data?.members.find((m) => m.id === memberId)
  const items = list.data?.pages.flatMap((p) => p.items) ?? []
  if (list.isPending) return <RecordRowsSkeleton rows={3} />
  if (list.isError) return <ErrorState message={errorMessage(list.error, t)} onRetry={() => void list.refetch()} />
  if (!items.length)
    return (
      <EmptyState
        icon={<Camera size={28} aria-hidden />}
        title={t('empty.recordsTitle')}
        body={t('empty.recordsBody')}
      />
    )
  return (
    <div className="space-y-2">
      <RecordRowList>
        {items.slice(0, 20).map((r) => (
          <li key={r.id}>
            <Link to="/app/records/$recordId" params={{ recordId: r.id }} className={recordRowClass()}>
              <RecordRow {...recordRowProps(r, member, t, locale)} />
            </Link>
          </li>
        ))}
      </RecordRowList>
      <Link
        to="/app/records"
        search={{ member: memberId }}
        className="press inline-flex min-h-12 items-center rounded-input px-3 font-semibold text-primary hover:bg-tint"
      >
        {t('health.records.all')}
      </Link>
    </div>
  )
}
