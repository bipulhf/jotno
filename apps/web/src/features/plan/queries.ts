import type { ExportDto, PlanOverviewDto } from '@jotno/shared/types/billing'
import { useQuery } from '@tanstack/react-query'
import { api } from '~/lib/api'

export const planKey = ['plan'] as const
export const exportsKey = ['exports'] as const

export const usePlan = () => useQuery({ queryKey: planKey, queryFn: () => api.get<PlanOverviewDto>('/plan') })

/** Polls while an export is being prepared. */
export const useExports = () =>
  useQuery({
    queryKey: exportsKey,
    queryFn: async () => (await api.get<{ exports: ExportDto[] }>('/exports')).exports,
    refetchInterval: (q) =>
      q.state.data?.some((e) => e.status === 'queued' || e.status === 'building') ? 3000 : false,
  })
