import { formatDate, formatTaka } from '@jotno/shared/format'
import type { RecordType } from '@jotno/shared/schemas/records'
import { Link, useNavigate } from '@tanstack/react-router'
import { Camera, FolderOpen, FolderPlus, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAddSheet } from '~/components/shell/add-sheet-context'
import { RecordListSkeleton, RowsSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Chip, ChoiceChip } from '~/components/ui/Chip'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { MemberStrip } from '~/components/ui/MemberStrip'
import { PullToRefresh } from '~/components/ui/PullToRefresh'
import { RecordCard } from '~/components/ui/RecordCard'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { TimelineGroup } from '~/components/ui/TimelineGroup'
import { useIsDesktop } from '~/hooks/use-media-query'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { useFamily } from '~/lib/queries'
import { useEpisodes, useRecordList } from '~/lib/record-queries'
import { clean } from '~/lib/search-params'
import { EpisodeFormSheet } from './EpisodeFormSheet'
import { RecordDetailPage } from './RecordDetailPage'
import { groupByMonth, recordCardProps } from './record-display'

const TYPES: RecordType[] = ['prescription', 'test_report', 'bill', 'pharmacy_entry', 'vaccination', 'other']

export type RecordsSearch = {
  member?: string | undefined
  type?: RecordType | undefined
  view?: 'timeline' | 'episodes' | undefined
  /** Desktop only: record open in the right pane. */
  selected?: string | undefined
}

export function RecordsPage({ search }: { search: RecordsSearch }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const add = useAddSheet()
  const family = useFamily()
  const view = search.view ?? 'timeline'
  const setSearch = (patch: Partial<RecordsSearch>) =>
    void navigate({ to: '/app/records', search: clean({ ...search, ...patch }), replace: true })
  const list = useRecordList({ member: search.member, types: search.type ? [search.type] : [] })
  const episodes = useEpisodes(search.member)
  const [newEpisode, setNewEpisode] = useState(false)
  const sentinel = useRef<HTMLDivElement>(null)
  const items = list.data?.pages.flatMap((p) => p.items) ?? []
  const members = new Map((family.data?.members ?? []).map((m) => [m.id, m]))
  const isDesktop = useIsDesktop()
  const twoPane = isDesktop && view === 'timeline'
  // desktop: the newest record is open on the right until another one is picked
  const shown = search.selected ?? (twoPane ? items[0]?.id : undefined)

  useEffect(() => {
    const el = sentinel.current
    if (!el) return
    const io = new IntersectionObserver((e) => {
      if (e[0]?.isIntersecting && list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage()
    })
    io.observe(el)
    return () => io.disconnect()
  }, [list])

  const memberFilter = family.data ? (
    <MemberStrip
      label={t('home.filterByMember')}
      pills={isDesktop}
      members={family.data.members.map((m) => ({
        id: m.id,
        name: m.name,
        colorIndex: m.colorIndex,
        photoUrl: m.photoUrl,
      }))}
      value={search.member ?? null}
      onChange={(id) => setSearch({ member: id ?? undefined })}
    />
  ) : null
  const viewSwitch = (
    <SegmentedControl
      label={t('records.view')}
      value={view}
      onChange={(v) => setSearch({ view: v })}
      segments={[
        { value: 'timeline', label: t('records.timeline') },
        { value: 'episodes', label: t('records.episodes') },
      ]}
    />
  )
  const typeFilter = (
    <fieldset
      className={
        isDesktop
          ? 'flex min-w-0 flex-wrap gap-2'
          : '-mx-4 flex min-w-0 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:-mx-6 md:px-6'
      }
    >
      <legend className="sr-only">{t('records.filterType')}</legend>
      <ChoiceChip selected={!search.type} onClick={() => setSearch({ type: undefined })}>
        {t('records.allTypes')}
      </ChoiceChip>
      {TYPES.map((ty) => (
        <ChoiceChip
          key={ty}
          selected={search.type === ty}
          onClick={() => setSearch({ type: search.type === ty ? undefined : ty })}
        >
          {t(`records.typePlural.${ty}`)}
        </ChoiceChip>
      ))}
    </fieldset>
  )

  return (
    <>
      <AppBar
        title={t('nav.records')}
        collapseOnScroll
        action={
          <Link
            to="/app/ask"
            search={{ mode: 'results' }}
            aria-label={t('records.search')}
            className="press inline-flex size-12 items-center justify-center rounded-full text-ink-2 hover:bg-sunken"
          >
            <Search size={24} aria-hidden />
          </Link>
        }
      />
      <PullToRefresh onRefresh={() => Promise.all([list.refetch(), episodes.refetch()])}>
        {isDesktop ? (
          // laptop: every filter in one bar above the list and the record, so the list starts at the top
          <div className="w-full px-4 pt-4 lg:px-8">
            <div className="space-y-3 rounded-panel border border-line bg-surface p-3.5 shadow-soft/50">
              {memberFilter}
              <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
                <div className="min-w-0 flex-1">{view === 'timeline' ? typeFilter : null}</div>
                <div className="w-[260px] shrink-0">{viewSwitch}</div>
              </div>
            </div>
          </div>
        ) : null}
        <div
          className={cn(
            'w-full px-4 py-4',
            twoPane
              ? 'grid grid-cols-[minmax(0,330px)_minmax(0,1fr)] items-start gap-6 lg:px-8 xl:grid-cols-[minmax(0,430px)_minmax(0,1fr)]'
              : 'md:px-6 lg:px-8',
          )}
        >
          <div className="min-w-0 space-y-4">
            {isDesktop ? null : (
              <>
                {memberFilter}
                {viewSwitch}
              </>
            )}
            {view === 'timeline' ? (
              <>
                {isDesktop ? null : typeFilter}
                {list.isPending ? (
                  <RecordListSkeleton rows={5} />
                ) : list.isError ? (
                  <ErrorState message={errorMessage(list.error, t)} onRetry={() => void list.refetch()} />
                ) : items.length === 0 ? (
                  <EmptyState
                    icon={<Camera size={28} aria-hidden />}
                    title={search.member || search.type ? t('records.emptyFiltered') : t('empty.recordsTitle')}
                    body={search.member || search.type ? undefined : t('empty.recordsBody')}
                    action={
                      <Button block onClick={add.open}>
                        {t('empty.recordsAction')}
                      </Button>
                    }
                  />
                ) : (
                  <div className="space-y-4">
                    {groupByMonth(items, locale, t('records.noDate')).map((g) => (
                      <TimelineGroup key={g.key} label={g.label}>
                        {g.items.map((r) =>
                          twoPane ? (
                            <Link
                              key={r.id}
                              to="/app/records"
                              search={clean({ ...search, selected: r.id })}
                              replace
                              aria-current={shown === r.id ? 'true' : undefined}
                              className="block rounded-card transition-shadow hover:shadow-soft aria-[current]:ring-2 aria-[current]:ring-primary/60 aria-[current]:[&>*]:bg-tint"
                            >
                              <RecordCard
                                {...recordCardProps(r, members.get(r.memberId), t, locale)}
                                variant="compact"
                              />
                            </Link>
                          ) : (
                            <Link
                              key={r.id}
                              to="/app/records/$recordId"
                              params={{ recordId: r.id }}
                              className="hover-lift block rounded-card"
                            >
                              <RecordCard {...recordCardProps(r, members.get(r.memberId), t, locale)} />
                            </Link>
                          ),
                        )}
                      </TimelineGroup>
                    ))}
                    <div ref={sentinel} />
                    {list.isFetchingNextPage ? <RecordListSkeleton rows={1} /> : null}
                  </div>
                )}
              </>
            ) : (
              <section className="space-y-3">
                <Button
                  variant="secondary"
                  icon={<FolderPlus size={20} aria-hidden />}
                  onClick={() => setNewEpisode(true)}
                >
                  {t('records.episode.new')}
                </Button>
                {episodes.isPending ? (
                  <RowsSkeleton rows={2} />
                ) : !episodes.data?.length ? (
                  <EmptyState title={t('records.episode.emptyTitle')} body={t('records.episode.emptyBody')} />
                ) : (
                  <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                    {episodes.data.map((e) => {
                      const m = members.get(e.memberId)
                      return (
                        <Link
                          key={e.id}
                          to="/app/records/episodes/$episodeId"
                          params={{ episodeId: e.id }}
                          className="press flex items-start gap-3 rounded-card border border-line bg-surface p-4"
                        >
                          {m ? (
                            <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl} size={40} />
                          ) : null}
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold">{e.title}</span>
                            <span className="block text-sm text-ink-2">
                              {m ? `${m.name} · ` : ''}
                              {formatDate(e.startDate, locale)}
                              {e.endDate ? ` – ${formatDate(e.endDate, locale)}` : ''}
                            </span>
                            <span className="mt-1.5 flex flex-wrap gap-1.5">
                              <Chip variant={e.status === 'ongoing' ? 'needsCheck' : 'neutral'}>
                                {t(`records.episode.status.${e.status}`)}
                              </Chip>
                              <Chip>{t('records.episode.count', { n: e.recordCount })}</Chip>
                              {e.totalCost > 0 ? <Chip>{formatTaka(e.totalCost, locale)}</Chip> : null}
                            </span>
                          </span>
                        </Link>
                      )
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
          {twoPane ? (
            <aside
              aria-label={t('records.detailPane')}
              className="sticky top-20 h-[calc(100dvh-6rem)] overflow-y-auto rounded-panel border border-line bg-surface shadow-soft"
            >
              {shown ? (
                <RecordDetailPage key={shown} recordId={shown} embedded />
              ) : (
                <div className="flex h-full items-center justify-center p-6">
                  <EmptyState icon={<FolderOpen size={28} aria-hidden />} title={t('records.pickOne')} />
                </div>
              )}
            </aside>
          ) : null}
        </div>
      </PullToRefresh>
      {family.data ? (
        <EpisodeFormSheet
          open={newEpisode}
          onOpenChange={setNewEpisode}
          family={family.data}
          defaultMember={search.member}
        />
      ) : null}
    </>
  )
}
