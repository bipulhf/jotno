import type { LabSeriesDto } from '@jotno/shared/types/chat'
import type {
  ComingUpDto,
  DirectoryEntryDto,
  MedicinesDto,
  MemberTestDto,
  SpendingDto,
  VaccinesDto,
} from '@jotno/shared/types/health'
import { useQuery } from '@tanstack/react-query'
import { api } from '~/lib/api'

export const hk = {
  medicines: (m: string) => ['health', 'medicines', m] as const,
  tests: (m: string) => ['health', 'tests', m] as const,
  series: (m: string, key: string, from?: string) => ['health', 'series', m, key, from ?? ''] as const,
  vaccines: (m: string) => ['health', 'vaccines', m] as const,
  spending: (p: string) => ['health', 'spending', p] as const,
  directory: (k: string) => ['health', 'directory', k] as const,
  comingUp: (m?: string) => ['health', 'coming-up', m ?? ''] as const,
}

export const useMedicines = (memberId: string) =>
  useQuery({ queryKey: hk.medicines(memberId), queryFn: () => api.get<MedicinesDto>(`/members/${memberId}/medicines`) })

export const useMemberTests = (memberId: string) =>
  useQuery({
    queryKey: hk.tests(memberId),
    queryFn: async () => (await api.get<{ tests: MemberTestDto[] }>(`/members/${memberId}/tests`)).tests,
  })

export type SeriesDto = Omit<LabSeriesDto, 'points'> & {
  points: (LabSeriesDto['points'][number] & { facility: string | null })[]
}
export const useLabSeries = (memberId: string, key: string, from?: string) =>
  useQuery({
    queryKey: hk.series(memberId, key, from),
    queryFn: () =>
      api.get<SeriesDto>(
        `/members/${memberId}/tests/series?key=${encodeURIComponent(key)}${from ? `&from=${from}` : ''}`,
      ),
  })

export const useVaccines = (memberId: string) =>
  useQuery({ queryKey: hk.vaccines(memberId), queryFn: () => api.get<VaccinesDto>(`/members/${memberId}/vaccines`) })

export const useSpending = (q: { from?: string; to?: string; members?: string[] }) => {
  const p = new URLSearchParams()
  if (q.from) p.set('from', q.from)
  if (q.to) p.set('to', q.to)
  if (q.members?.length) p.set('members', q.members.join(','))
  const qs = p.toString()
  return useQuery({ queryKey: hk.spending(qs), queryFn: () => api.get<SpendingDto>(`/spending?${qs}`) })
}

export const useDirectory = (kind: 'doctors' | 'facilities') =>
  useQuery({
    queryKey: hk.directory(kind),
    queryFn: async () => (await api.get<{ entries: DirectoryEntryDto[] }>(`/directory/${kind}`)).entries,
  })

export const useComingUp = (member?: string) =>
  useQuery({
    queryKey: hk.comingUp(member),
    queryFn: () => api.get<ComingUpDto>(`/home/coming-up${member ? `?member=${member}` : ''}`),
  })
