import { formatDate, formatTaka } from '@jotno/shared/format'
import type { RecordType } from '@jotno/shared/schemas/records'
import { Link, useNavigate } from '@tanstack/react-router'
import { Camera, FolderOpen, FolderPlus, Plus, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAddSheet } from '~/components/shell/add-sheet-context'
import { RecordRowsSkeleton, RowsSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Chip } from '~/components/ui/Chip'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { MemberStrip } from '~/components/ui/MemberStrip'
import { PullToRefresh } from '~/components/ui/PullToRefresh'
import { RecordRow, RecordRowList, recordRowClass } from '~/components/ui/RecordRow'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { Skeleton } from '~/components/ui/Skeleton'
import { useIsDesktop } from '~/hooks/use-media-query'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { useFamily } from '~/lib/queries'
import { useEpisodes, useRecordList } from '~/lib/record-queries'
import { clean } from '~/lib/search-params'
import { EpisodeFormSheet } from './EpisodeFormSheet'
import { RecordDetailPage } from './RecordDetailPage'
import { MemberFilterChip, TypeChips } from './RecordFilters'
import { groupByMonth, recordRowProps } from './record-display'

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
  // laptop: list | open record, side by side (not when there is nothing to open)
  const twoPane = isDesktop && view === 'timeline' && !list.isError && (list.isPending || items.length > 0)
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

  const memberList = (family.data?.members ?? []).map((m) => ({
    id: m.id,
    name: m.name,
    colorIndex: m.colorIndex,
    photoUrl: m.photoUrl,
  }))
  const memberChip = family.data ? (
    <MemberFilterChip
      members={memberList}
      value={search.member ?? null}
      onChange={(id) => setSearch({ member: id ?? undefined, selected: undefined })}
    />
  ) : null
  const filtered = Boolean(search.member || search.type)

  const timeline = list.isPending ? (
    <RecordRowsSkeleton rows={6} />
  ) : list.isError ? (
    <ErrorState message={errorMessage(list.error, t)} onRetry={() => void list.refetch()} />
  ) : items.length === 0 ? (
    <EmptyState
      icon={<Camera size={28} aria-hidden />}
      title={filtered ? t('records.emptyFiltered') : t('empty.recordsTitle')}
      body={filtered ? undefined : t('empty.recordsBody')}
      action={
        filtered ? (
          <Button block variant="secondary" onClick={() => setSearch({ member: undefined, type: undefined })}>
            {t('records.clearFilters')}
          </Button>
        ) : (
          <Button block variant="cta" onClick={add.open}>
            {t('empty.recordsAction')}
          </Button>
        )
      }
    />
  ) : (
    <div className="space-y-1">
      {groupByMonth(items, locale, t('records.noDate')).map((g) => (
        <section key={g.key} aria-label={g.label}>
          <h2 className="sticky top-14 z-10 -mx-1 bg-bg/95 px-2 pt-3 pb-2 text-sm font-bold text-ink-2 backdrop-blur-sm">
            {g.label}
          </h2>
          <RecordRowList>
            {g.items.map((r) => (
              <li key={r.id}>
                {twoPane ? (
                  <Link
                    to="/app/records"
                    search={clean({ ...search, selected: r.id })}
                    replace
                    aria-current={shown === r.id ? 'true' : undefined}
                    className={recordRowClass(shown === r.id)}
                  >
                    <RecordRow {...recordRowProps(r, members.get(r.memberId), t, locale)} />
                  </Link>
                ) : (
                  <Link to="/app/records/$recordId" params={{ recordId: r.id }} className={recordRowClass()}>
                    <RecordRow {...recordRowProps(r, members.get(r.memberId), t, locale)} />
                  </Link>
                )}
              </li>
            ))}
          </RecordRowList>
        </section>
      ))}
      <div ref={sentinel} />
      {list.isFetchingNextPage ? <RecordRowsSkeleton rows={1} /> : null}
    </div>
  )

  const episodeList = (
    <section className="space-y-3">
      <Button variant="secondary" icon={<FolderPlus size={20} aria-hidden />} onClick={() => setNewEpisode(true)}>
        {t('records.episode.new')}
      </Button>
      {episodes.isPending ? (
        <RowsSkeleton rows={2} />
      ) : episodes.isError ? (
        <ErrorState message={errorMessage(episodes.error, t)} onRetry={() => void episodes.refetch()} />
      ) : !episodes.data.length ? (
        <EmptyState
          icon={<FolderOpen size={28} aria-hidden />}
          title={t('records.episode.emptyTitle')}
          body={t('records.episode.emptyBody')}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {episodes.data.map((e) => {
            const m = members.get(e.memberId)
            return (
              <Link
                key={e.id}
                to="/app/records/episodes/$episodeId"
                params={{ episodeId: e.id }}
                className="press flex items-start gap-3 rounded-[20px] bg-surface p-4 shadow-soft/40 hover:bg-sunken/60"
              >
                {m ? <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl} size={40} /> : null}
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
  )

  return (
    <>
      <AppBar
        title={t('nav.records')}
        large
        action={
          isDesktop ? (
            <Button icon={<Plus size={18} aria-hidden />} onClick={add.open}>
              {t('shell.addRecord')}
            </Button>
          ) : undefined
        }
      />
      <PullToRefresh onRefresh={() => Promise.all([list.refetch(), episodes.refetch()])}>
        <div className="w-full px-4 pt-3 pb-6 md:px-6 lg:space-y-6 lg:px-10 lg:pt-4">
          {isDesktop ? (
            <div className="space-y-5 border-b border-line pb-5">
              <p className="text-sm text-ink-2">{t('records.desktopSubtitle')}</p>
              {family.data ? (
                <MemberStrip
                  pills
                  label={t('home.filterByMember')}
                  members={memberList}
                  value={search.member ?? null}
                  onChange={(id) => setSearch({ member: id ?? undefined, selected: undefined })}
                />
              ) : null}
              {view === 'timeline' ? (
                <TypeChips value={search.type} onChange={(ty) => setSearch({ type: ty, selected: undefined })} />
              ) : null}
            </div>
          ) : null}
          <div
            className={cn(
              'min-w-0',
              twoPane &&
                'grid grid-cols-[minmax(260px,0.8fr)_minmax(0,1.2fr)] items-start gap-6 xl:grid-cols-[minmax(300px,0.75fr)_minmax(0,1.25fr)]',
            )}
          >
            <div className="records-list-column min-w-0 space-y-3">
              <Link
                to="/app/ask"
                search={{ mode: 'results' }}
                className="press flex min-h-12 items-center gap-2.5 rounded-full bg-surface px-4 text-ink-2 shadow-soft/40 hover:text-ink lg:rounded-xl lg:border lg:border-line lg:shadow-none"
              >
                <Search size={20} aria-hidden className="shrink-0" />
                <span className="truncate">{t('records.searchHint')}</span>
              </Link>
              <SegmentedControl
                label={t('records.view')}
                value={view}
                onChange={(v) => setSearch({ view: v })}
                segments={[
                  { value: 'timeline', label: t('records.timeline') },
                  { value: 'episodes', label: t('records.episodes') },
                ]}
              />
              {isDesktop ? null : view === 'timeline' ? (
                <TypeChips
                  lead={memberChip}
                  value={search.type}
                  onChange={(ty) => setSearch({ type: ty, selected: undefined })}
                />
              ) : (
                <div className="flex">{memberChip}</div>
              )}
              {view === 'timeline' ? timeline : episodeList}
            </div>
            {twoPane ? (
              <aside
                aria-label={t('records.detailPane')}
                className="record-detail-pane sticky top-[88px] h-[calc(100dvh-104px)] overflow-y-auto rounded-[24px] bg-surface shadow-soft/50"
              >
                {shown ? (
                  <RecordDetailPage key={shown} recordId={shown} embedded />
                ) : list.isPending ? (
                  <div className="space-y-3 p-6">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-8 w-2/3" />
                    <Skeleton className="h-40 w-full rounded-card" />
                  </div>
                ) : (
                  <div className="flex h-full items-center justify-center p-6">
                    <EmptyState icon={<FolderOpen size={28} aria-hidden />} title={t('records.pickOne')} />
                  </div>
                )}
              </aside>
            ) : null}
          </div>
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
