import { useQuery } from '@tanstack/react-query'
import { api } from '~/lib/api'

/** Admin data: `['admin', ...path]` keys, one GET per screen. */
export const adminKey = (path: string) => ['admin', path] as const

export function useAdmin<T>(path: string, opts: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: adminKey(path),
    queryFn: () => api.get<T>(`/admin${path}`),
    enabled: opts.enabled ?? true,
  })
}
