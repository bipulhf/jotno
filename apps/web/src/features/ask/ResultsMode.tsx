import { addDays, toLocalDate } from '@jotno/shared/dates'
import type { RecordType } from '@jotno/shared/schemas/records'
import type { SearchResultDto } from '@jotno/shared/types/records'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronDown, Clock, FileSearch, Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { RecordListSkeleton } from '~/components/skeletons/AppSkeletons'
import { Button } from '~/components/ui/Button'
import { ChoiceChip } from '~/components/ui/Chip'
import { DateField } from '~/components/ui/DateField'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { RecordCard } from '~/components/ui/RecordCard'
import { Sheet } from '~/components/ui/Sheet'
import { useIsDesktop } from '~/hooks/use-media-query'
import { useI18n } from '~/i18n/context'
import { track } from '~/lib/analytics'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { useFamily } from '~/lib/queries'
import { RecordDetailPage } from '../records/RecordDetailPage'
import { recordCardProps } from '../records/record-display'
import { highlight } from './highlight'
import { clearRecentSearches, recentSearches, rememberSearch } from './search-prefs'

const TYPES: RecordType[] = ['prescription', 'test_report', 'bill', 'pharmacy_entry', 'vaccination', 'other']
const PRESETS = ['all', '30d', '6m', '1y', 'custom'] as const
type Preset = (typeof PRESETS)[number]
type Filters = { members: string[]; types: RecordType[]; preset: Preset; from: string; to: string }
const EMPTY: Filters = { members: [], types: [], preset: 'all', from: '', to: '' }

function range(f: Filters): { from?: string; to?: string } {
  const today = toLocalDate(new Date())
  if (f.preset === '30d') return { from: addDays(today, -30) }
  if (f.preset === '6m') return { from: addDays(today, -183) }
  if (f.preset === '1y') return { from: addDays(today, -365) }
  if (f.preset === 'custom') return { ...(f.from ? { from: f.from } : {}), ...(f.to ? { to: f.to } : {}) }
  return {}
}

const toggle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x])

/** Results mode (01 §6.1): keyword + fuzzy + meaning search, no AI quota. Desktop: results | record. */
export function ResultsMode({ selected }: { selected?: string | undefined }) {
  const { t, locale } = useI18n()
  const family = useFamily()
  const members = new Map((family.data?.members ?? []).map((m) => [m.id, m]))
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [filters, setFilters] = useState<Filters>(EMPTY)
  const [sheet, setSheet] = useState<null | 'member' | 'type' | 'date'>(null)
  const [recent, setRecent] = useState<string[]>([])
  const input = useRef<HTMLInputElement>(null)
  const sentinel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setRecent(recentSearches())
    input.current?.focus()
  }, [])
  useEffect(() => {
    const h = setTimeout(() => setDebounced(q.trim()), 300)
    return () => clearTimeout(h)
  }, [q])

  const r = range(filters)
  const active =
    Boolean(debounced) || filters.members.length > 0 || filters.types.length > 0 || filters.preset !== 'all'
  const res = useInfiniteQuery({
    queryKey: ['search', debounced, filters.members, filters.types, r.from, r.to],
    enabled: active,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const p = new URLSearchParams({ q: debounced, cursor: String(pageParam) })
      if (filters.members.length) p.set('members', filters.members.join(','))
      if (filters.types.length) p.set('types', filters.types.join(','))
      if (r.from) p.set('from', r.from)
      if (r.to) p.set('to', r.to)
      const out = await api.get<SearchResultDto>(`/search?${p}`)
      // that a search happened and how it went, never what was searched
      if (pageParam === 0)
        track('records_searched', {
          has_text: Boolean(debounced),
          filters: filters.members.length + filters.types.length + (filters.preset !== 'all' ? 1 : 0),
          results: out.items.length >= 10 ? '10+' : String(out.items.length),
        })
      return out
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })
  useEffect(() => {
    const el = sentinel.current
    if (!el) return
    const io = new IntersectionObserver((e) => {
      if (e[0]?.isIntersecting && res.hasNextPage && !res.isFetchingNextPage) void res.fetchNextPage()
    })
    io.observe(el)
    return () => io.disconnect()
  }, [res])
  useEffect(() => {
    if (debounced && res.isSuccess) rememberSearch(debounced)
  }, [debounced, res.isSuccess])

  const items = res.data?.pages.flatMap((p) => p.items) ?? []
  const terms = res.data?.pages[0]?.terms ?? []
  const count = (n: number) => (n ? ` · ${locale === 'bn' ? n.toLocaleString('bn-BD') : n}` : '')
  const twoPane = useIsDesktop()
  const shown = twoPane ? (selected ?? items[0]?.id) : undefined

  return (
    <div
      className={cn(
        twoPane &&
          'grid grid-cols-[minmax(0,340px)_minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,520px)_minmax(0,1fr)]',
      )}
    >
      <div className="min-w-0 space-y-3">
        {/* biome-ignore lint/a11y/useSemanticElements: <search> isn't typed in React yet; role keeps the landmark */}
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            setDebounced(q.trim())
            input.current?.blur()
          }}
          className="relative"
        >
          <label htmlFor="ask-search" className="sr-only">
            {t('ask.searchLabel')}
          </label>
          <Search
            size={20}
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-2"
          />
          <input
            ref={input}
            id="ask-search"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('ask.searchPlaceholder')}
            className="min-h-12 w-full rounded-input border border-line-strong/60 bg-surface pr-12 pl-10 text-base text-ink shadow-soft/40 placeholder:text-ink-3 focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
          />
          {q ? (
            <button
              type="button"
              aria-label={t('ask.clear')}
              onClick={() => {
                setQ('')
                setDebounced('')
                input.current?.focus()
              }}
              className="press absolute top-0 right-0 inline-flex size-12 items-center justify-center text-ink-2"
            >
              <X size={20} aria-hidden />
            </button>
          ) : null}
        </form>

        <div
          className={cn(
            '-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:-mx-6 md:px-6',
            twoPane && 'mx-0 flex-wrap overflow-visible px-0 md:mx-0 md:px-0',
          )}
        >
          <ChoiceChip selected={filters.members.length > 0} onClick={() => setSheet('member')}>
            {t('ask.filter.member')}
            {count(filters.members.length)}
            <ChevronDown size={16} aria-hidden />
          </ChoiceChip>
          <ChoiceChip selected={filters.types.length > 0} onClick={() => setSheet('type')}>
            {t('ask.filter.type')}
            {count(filters.types.length)}
            <ChevronDown size={16} aria-hidden />
          </ChoiceChip>
          <ChoiceChip selected={filters.preset !== 'all'} onClick={() => setSheet('date')}>
            {filters.preset === 'all' ? t('ask.filter.date') : t(`ask.preset.${filters.preset}`)}
            <ChevronDown size={16} aria-hidden />
          </ChoiceChip>
          {filters.members.length || filters.types.length || filters.preset !== 'all' ? (
            <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY)}>
              {t('ask.filter.clear')}
            </Button>
          ) : null}
        </div>

        {!active ? (
          recent.length ? (
            <section className="space-y-1">
              <div className="flex items-center justify-between">
                <h2 className="text-md font-semibold">{t('ask.recent')}</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    clearRecentSearches()
                    setRecent([])
                  }}
                >
                  {t('ask.clearRecent')}
                </Button>
              </div>
              <ul className="-mx-4 md:-mx-6 lg:mx-0">
                {recent.map((r) => (
                  <li key={r}>
                    <button
                      type="button"
                      onClick={() => {
                        setQ(r)
                        setDebounced(r)
                      }}
                      className="press flex min-h-12 w-full items-center gap-3 px-4 text-left hover:bg-sunken md:px-6 lg:rounded-xl lg:px-3"
                    >
                      <Clock size={18} aria-hidden className="shrink-0 text-ink-2" />
                      <span className="truncate">{r}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <EmptyState
              icon={<Search size={28} aria-hidden />}
              title={t('ask.searchEmptyTitle')}
              body={t('ask.searchEmptyBody')}
            />
          )
        ) : res.isPending ? (
          <RecordListSkeleton rows={4} />
        ) : res.isError ? (
          <ErrorState message={errorMessage(res.error, t)} onRetry={() => void res.refetch()} />
        ) : !items.length ? (
          <EmptyState
            icon={<Search size={28} aria-hidden />}
            title={t('ask.noResults')}
            body={t('ask.noResultsBody')}
          />
        ) : (
          <ul className="space-y-2" aria-label={t('ask.resultsLabel')}>
            {items.map((it) => (
              <li key={it.id}>
                {twoPane ? (
                  <Link
                    to="/app/ask"
                    search={{ mode: 'results', selected: it.id }}
                    replace
                    aria-current={shown === it.id ? 'true' : undefined}
                    className="block rounded-card aria-[current]:ring-2 aria-[current]:ring-primary"
                  >
                    <RecordCard
                      {...recordCardProps(it, members.get(it.memberId), t, locale)}
                      snippet={it.snippet ? highlight(it.snippet, terms) : null}
                    />
                  </Link>
                ) : (
                  <Link
                    to="/app/records/$recordId"
                    params={{ recordId: it.id }}
                    className="hover-lift block rounded-card"
                  >
                    <RecordCard
                      {...recordCardProps(it, members.get(it.memberId), t, locale)}
                      snippet={it.snippet ? highlight(it.snippet, terms) : null}
                    />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
        {active && items.length ? (
          <>
            <div ref={sentinel} />
            {res.isFetchingNextPage ? <RecordListSkeleton rows={1} /> : null}
          </>
        ) : null}
      </div>
      {twoPane ? (
        <aside
          aria-label={t('records.detailPane')}
          className="sticky top-20 flex h-[calc(100dvh-6rem)] flex-col overflow-hidden rounded-panel border border-line bg-surface shadow-soft"
        >
          {shown && active && items.length ? (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto">
                <RecordDetailPage key={shown} recordId={shown} embedded />
              </div>
              <div className="border-t border-line p-3">
                <Link
                  to="/app/records/$recordId"
                  params={{ recordId: shown }}
                  className="press inline-flex min-h-11 w-full items-center justify-center rounded-full border border-line-strong/60 font-semibold text-ink hover:bg-sunken"
                >
                  {t('ask.openFull')}
                </Link>
              </div>
            </>
          ) : (
            <div className="flex h-full items-center justify-center p-6">
              <EmptyState icon={<FileSearch size={28} aria-hidden />} title={t('ask.pickResult')} />
            </div>
          )}
        </aside>
      ) : null}

      <Sheet open={sheet === 'member'} onOpenChange={(o) => !o && setSheet(null)} title={t('ask.filter.member')}>
        <div className="flex flex-wrap gap-2">
          {(family.data?.members ?? []).map((m) => (
            <ChoiceChip
              key={m.id}
              selected={filters.members.includes(m.id)}
              onClick={() => setFilters((f) => ({ ...f, members: toggle(f.members, m.id) }))}
            >
              {m.name}
            </ChoiceChip>
          ))}
        </div>
        <Button block className="mt-4" onClick={() => setSheet(null)}>
          {t('ask.filter.done')}
        </Button>
      </Sheet>
      <Sheet open={sheet === 'type'} onOpenChange={(o) => !o && setSheet(null)} title={t('ask.filter.type')}>
        <div className="flex flex-wrap gap-2">
          {TYPES.map((ty) => (
            <ChoiceChip
              key={ty}
              selected={filters.types.includes(ty)}
              onClick={() => setFilters((f) => ({ ...f, types: toggle(f.types, ty) }))}
            >
              {t(`records.typePlural.${ty}`)}
            </ChoiceChip>
          ))}
        </div>
        <Button block className="mt-4" onClick={() => setSheet(null)}>
          {t('ask.filter.done')}
        </Button>
      </Sheet>
      <Sheet open={sheet === 'date'} onOpenChange={(o) => !o && setSheet(null)} title={t('ask.filter.date')}>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <ChoiceChip
              key={p}
              selected={filters.preset === p}
              onClick={() => setFilters((f) => ({ ...f, preset: p }))}
            >
              {t(`ask.preset.${p}`)}
            </ChoiceChip>
          ))}
        </div>
        <div className={cn('mt-4 grid gap-3', filters.preset !== 'custom' && 'hidden')}>
          <DateField
            label={t('ask.from')}
            value={filters.from}
            onChange={(v) => setFilters((f) => ({ ...f, from: v ?? '' }))}
          />
          <DateField
            label={t('ask.to')}
            value={filters.to}
            onChange={(v) => setFilters((f) => ({ ...f, to: v ?? '' }))}
          />
        </div>
        <Button block className="mt-4" onClick={() => setSheet(null)}>
          {t('ask.filter.done')}
        </Button>
      </Sheet>
    </div>
  )
}
