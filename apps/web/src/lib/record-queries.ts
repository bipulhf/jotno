import type { EpisodeDto, RecordDetailDto, RecordSummaryDto, UsageDto } from '@jotno/shared/types/records'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api } from './api'
import { networkFirst, readRecord, saveRecord } from './offline-store'

export type RecordFilters = { member?: string | undefined; types?: string[] | undefined; episode?: string | undefined }

export const rk = {
  list: (f: RecordFilters) => ['records', 'list', f] as const,
  detail: (id: string) => ['records', 'detail', id] as const,
  episodes: (member?: string) => ['records', 'episodes', member ?? 'all'] as const,
  episode: (id: string) => ['records', 'episode', id] as const,
  inbox: ['inbox'] as const,
  usage: ['usage'] as const,
}

export function useRecordList(f: RecordFilters, limit = 20) {
  return useInfiniteQuery({
    queryKey: rk.list(f),
    initialPageParam: '',
    queryFn: ({ pageParam }) => {
      const q = new URLSearchParams({ limit: String(limit) })
      if (f.member) q.set('member', f.member)
      if (f.types?.length) q.set('types', f.types.join(','))
      if (f.episode) q.set('episode', f.episode)
      if (pageParam) q.set('cursor', pageParam)
      return api.get<{ items: RecordSummaryDto[]; nextCursor: string | null }>(`/records?${q}`)
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })
}

/** A record; the last 30 opened stay readable offline (01 §11). */
export const useRecord = (id: string, draft = false) =>
  useQuery({
    queryKey: rk.detail(id),
    queryFn: () =>
      draft
        ? api.get<RecordDetailDto>(`/records/${id}?draft=1`)
        : networkFirst(
            () => api.get<RecordDetailDto>(`/records/${id}`),
            saveRecord,
            () => readRecord(id),
          ),
  })

export const useEpisodes = (member?: string) =>
  useQuery({
    queryKey: rk.episodes(member),
    queryFn: async () =>
      (await api.get<{ episodes: EpisodeDto[] }>(`/episodes${member ? `?member=${member}` : ''}`)).episodes,
  })

export const useEpisode = (id: string) =>
  useQuery({ queryKey: rk.episode(id), queryFn: () => api.get<EpisodeDto>(`/episodes/${id}`) })

export type Inbox = { items: RecordSummaryDto[]; counts: { processing: number; ready: number; failed: number } }

/** Polls every 3 s while something is being read; stops when idle or hidden (03 §4). */
export const useInbox = () =>
  useQuery({
    queryKey: rk.inbox,
    queryFn: () => api.get<Inbox>('/review/inbox'),
    refetchInterval: (q) => (q.state.data?.counts.processing ? 3000 : false),
    refetchIntervalInBackground: false,
  })

export const useUsage = () => useQuery({ queryKey: rk.usage, queryFn: () => api.get<UsageDto>('/family/usage') })

export const fileSrc = (fileId: string, variant: 'thumb' | 'preview' | 'original' = 'preview') =>
  `/api/v1/files/${fileId}/raw?variant=${variant}`
