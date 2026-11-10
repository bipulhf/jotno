import { createFileRoute } from '@tanstack/react-router'
import { UsersPage } from '~/features/admin/UsersPage'
import { clean, str } from '~/lib/search-params'

const pageOf = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= 10_000 ? v : undefined)

export const Route = createFileRoute('/admin/users/')({
  validateSearch: (s: Record<string, unknown>) => clean({ q: str(s.q), page: pageOf(s.page) }),
  component: function UsersRoute() {
    const s = Route.useSearch()
    return <UsersPage q={s.q ?? ''} page={s.page ?? 0} />
  },
})
