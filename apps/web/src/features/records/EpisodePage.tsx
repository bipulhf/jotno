import { formatDate, formatTaka } from '@jotno/shared/format'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { AppBar } from '~/components/ui/AppBar'
import { Card } from '~/components/ui/Card'
import { Chip } from '~/components/ui/Chip'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { OverflowMenu } from '~/components/ui/OverflowMenu'
import { RecordCard } from '~/components/ui/RecordCard'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { useFamily } from '~/lib/queries'
import { useEpisode, useRecordList } from '~/lib/record-queries'
import { EpisodeFormSheet } from './EpisodeFormSheet'
import { recordCardProps } from './record-display'

export function EpisodePage({ episodeId }: { episodeId: string }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const ep = useEpisode(episodeId)
  const list = useRecordList({ episode: episodeId }, 50)
  const family = useFamily()
  const [edit, setEdit] = useState(false)
  const [del, setDel] = useState(false)
  const items = list.data?.pages.flatMap((p) => p.items) ?? []
  const members = new Map((family.data?.members ?? []).map((m) => [m.id, m]))
  const e = ep.data
  return (
    <>
      <AppBar
        title={e?.title ?? t('records.episodes')}
        onBack={() => void navigate({ to: '/app/records', search: { view: 'episodes' } })}
        overflow={
          e ? (
            <OverflowMenu
              items={[
                {
                  key: 'edit',
                  label: t('records.episode.edit'),
                  icon: <Pencil size={20} aria-hidden />,
                  onSelect: () => setEdit(true),
                },
                {
                  key: 'del',
                  label: t('records.episode.delete'),
                  icon: <Trash2 size={20} aria-hidden />,
                  destructive: true,
                  onSelect: () => setDel(true),
                },
              ]}
            />
          ) : null
        }
      />
      <div className="mx-auto max-w-[960px] space-y-5 px-4 py-4">
        {ep.isPending ? (
          <ListSkeleton rows={2} label={t('state.loading')} />
        ) : ep.isError || !e ? (
          <ErrorState message={errorMessage(ep.error, t)} onRetry={() => void ep.refetch()} />
        ) : (
          <>
            <Card tone="tinted" className="grid grid-cols-2 gap-3 p-4">
              <p className="col-span-2 text-ink-2">
                {members.get(e.memberId)?.name} · {formatDate(e.startDate, locale)}
                {e.endDate ? ` – ${formatDate(e.endDate, locale)}` : ''}
              </p>
              <div>
                <p className="text-sm text-ink-2">{t('records.episode.records')}</p>
                <p className="text-lg font-semibold tabular">{t('records.episode.count', { n: e.recordCount })}</p>
              </div>
              <div>
                <p className="text-sm text-ink-2">{t('records.episode.cost')}</p>
                <p className="text-lg font-semibold tabular">{formatTaka(e.totalCost, locale)}</p>
              </div>
              <div className="col-span-2">
                <Chip variant={e.status === 'ongoing' ? 'needsCheck' : 'neutral'}>
                  {t(`records.episode.status.${e.status}`)}
                </Chip>
              </div>
            </Card>
            {list.isPending ? (
              <ListSkeleton rows={2} label={t('state.loading')} />
            ) : items.length ? (
              <div className="space-y-2">
                {items.map((r) => (
                  <Link
                    key={r.id}
                    to="/app/records/$recordId"
                    params={{ recordId: r.id }}
                    className="hover-lift block rounded-card"
                  >
                    <RecordCard {...recordCardProps(r, members.get(r.memberId), t, locale)} episode={null} />
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState title={t('records.episode.noRecords')} body={t('records.episode.noRecordsBody')} />
            )}
          </>
        )}
      </div>
      {e && family.data ? (
        <EpisodeFormSheet open={edit} onOpenChange={setEdit} family={family.data} episode={e} />
      ) : null}
      <ConfirmSheet
        open={del}
        onOpenChange={setDel}
        title={t('records.episode.deleteTitle')}
        body={t('records.episode.deleteBody')}
        confirmLabel={t('records.episode.delete')}
        destructive
        onConfirm={async () => {
          try {
            await api.delete(`/episodes/${episodeId}`)
            await qc.invalidateQueries({ queryKey: ['records'] })
            await navigate({ to: '/app/records', search: { view: 'episodes' }, replace: true })
          } catch (err) {
            toast.error(errorMessage(err, t))
          }
        }}
      />
    </>
  )
}
