import type { FamilyDto, InvitationDto, MeDto, MemberDto, SessionDto } from '@jotno/shared/types/api'
import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from './api'

export const qk = {
  me: ['me'] as const,
  family: ['family'] as const,
  member: (id: string) => ['member', id] as const,
  sessions: ['sessions'] as const,
  invitations: ['invitations'] as const,
  familyInvitations: ['family-invitations'] as const,
}

export const meQuery = queryOptions({ queryKey: qk.me, queryFn: () => api.get<MeDto>('/me'), staleTime: 60_000 })
export const familyQuery = queryOptions({ queryKey: qk.family, queryFn: () => api.get<FamilyDto>('/family') })

export const useMe = () => useQuery(meQuery)
export const useFamily = () => useQuery(familyQuery)
export const useMember = (id: string) =>
  useQuery({ queryKey: qk.member(id), queryFn: () => api.get<MemberDto>(`/members/${id}`) })
export const useSessions = () =>
  useQuery({
    queryKey: qk.sessions,
    queryFn: async () => (await api.get<{ sessions: SessionDto[] }>('/me/sessions')).sessions,
  })
export const useMyInvitations = () =>
  useQuery({
    queryKey: qk.invitations,
    queryFn: async () => (await api.get<{ invitations: InvitationDto[] }>('/invitations')).invitations,
  })
export const useFamilyInvitations = (enabled: boolean) =>
  useQuery({
    queryKey: qk.familyInvitations,
    enabled,
    queryFn: async () => (await api.get<{ invitations: InvitationDto[] }>('/family/invitations')).invitations,
  })
