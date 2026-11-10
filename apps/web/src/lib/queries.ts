import type { FamilyDto, InvitationDto, MeDto, MemberDto, SessionDto } from '@jotno/shared/types/api'
import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from './api'
import { networkFirst, readFamily, readMe, saveFamily, saveMe } from './offline-store'

export const qk = {
  me: ['me'] as const,
  family: ['family'] as const,
  member: (id: string) => ['member', id] as const,
  sessions: ['sessions'] as const,
  invitations: ['invitations'] as const,
  familyInvitations: ['family-invitations'] as const,
}

// me and family are kept on the device so the app opens offline (01 §11)
export const meQuery = queryOptions({
  queryKey: qk.me,
  queryFn: () => networkFirst(() => api.get<MeDto>('/me'), saveMe, readMe),
  staleTime: 60_000,
})
export const familyQuery = queryOptions({
  queryKey: qk.family,
  queryFn: () => networkFirst(() => api.get<FamilyDto>('/family'), saveFamily, readFamily),
})

export const useMe = () => useQuery(meQuery)
export const useFamily = () => useQuery(familyQuery)
export const useMember = (id: string) =>
  useQuery({
    queryKey: qk.member(id),
    queryFn: () =>
      networkFirst(
        () => api.get<MemberDto>(`/members/${id}`),
        async () => {},
        async () => (await readFamily())?.members.find((m) => m.id === id),
      ),
  })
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
