import type { ShareDto } from '@jotno/shared/types/sharing'
import { useQuery } from '@tanstack/react-query'
import { api } from '~/lib/api'

export const sharesKey = (memberId: string) => ['shares', memberId] as const

export const useShares = (memberId: string) =>
  useQuery({
    queryKey: sharesKey(memberId),
    queryFn: async () => (await api.get<{ shares: ShareDto[] }>(`/members/${memberId}/shares`)).shares,
  })
