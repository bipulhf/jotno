import { formatDate } from '@jotno/shared/format'
import type { MemberDto } from '@jotno/shared/types/api'
import type { DirectoryEntryDto } from '@jotno/shared/types/health'
import type { RecordSummaryDto } from '@jotno/shared/types/records'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Pencil } from 'lucide-react'
import { RowsSkeleton } from '~/components/skeletons/AppSkeletons'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { RecordCard } from '~/components/ui/RecordCard'
import { Sheet } from '~/components/ui/Sheet'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { recordCardProps } from '../records/record-display'

export type DirectoryKind = 'doctors' | 'facilities'

/** One doctor or hospital: how often the family went, and every visit, each opening its record. */
export function DirectoryEntrySheet({
  kind,
  entry,
  members,
  canEdit,
  onEdit,
  onOpenChange,
}: {
  kind: DirectoryKind
  entry: DirectoryEntryDto | null
  members: Map<string, MemberDto>
  canEdit: boolean
  onEdit: (e: DirectoryEntryDto) => void
  onOpenChange: (open: boolean) => void
}) {
  const { t, locale } = useI18n()
  const param = kind === 'doctors' ? 'doctor' : 'facility'
  const visits = useQuery({
    queryKey: ['records', 'directory', param, entry?.id],
    queryFn: async () =>
      (await api.get<{ items: RecordSummaryDto[] }>(`/records?${param}=${entry?.id}&limit=50`)).items,
    enabled: entry !== null,
  })
  return (
    <Sheet
      open={entry !== null}
      onOpenChange={onOpenChange}
      title={entry?.name ?? ''}
      description={entry?.specialty ?? undefined}
      footer={
        canEdit && entry ? (
          <Button variant="secondary" block icon={<Pencil size={18} aria-hidden />} onClick={() => onEdit(entry)}>
            {t('health.dir.edit')}
          </Button>
        ) : undefined
      }
    >
      {entry ? (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-input bg-sunken px-3 py-2.5">
              <dt className="text-sm text-ink-2">{t('health.dir.visitsLabel')}</dt>
              <dd className="font-heading text-lg font-semibold tabular">
                {t('health.dir.visitCount', { n: entry.visits })}
              </dd>
            </div>
            <div className="rounded-input bg-sunken px-3 py-2.5">
              <dt className="text-sm text-ink-2">{t('health.dir.lastVisit')}</dt>
              <dd className="font-heading text-lg font-semibold">
                {entry.lastVisit ? formatDate(entry.lastVisit, locale) : t('records.noDate')}
              </dd>
            </div>
          </dl>
          <section aria-labelledby="dir-visits" className="space-y-2">
            <h3 id="dir-visits" className="font-heading text-md font-semibold">
              {t('health.dir.visitsTitle')}
            </h3>
            {visits.isPending ? (
              <RowsSkeleton rows={2} />
            ) : visits.isError ? (
              <ErrorState message={errorMessage(visits.error, t)} onRetry={() => void visits.refetch()} />
            ) : visits.data.length ? (
              <div className="space-y-2">
                {visits.data.map((r) => (
                  <Link
                    key={r.id}
                    to="/app/records/$recordId"
                    params={{ recordId: r.id }}
                    className="hover-lift block rounded-card"
                  >
                    <RecordCard
                      {...recordCardProps(r, members.get(r.memberId), t, locale)}
                      variant="compact"
                      episode={null}
                    />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-ink-2">{t('health.dir.noVisits')}</p>
            )}
          </section>
        </div>
      ) : null}
    </Sheet>
  )
}
