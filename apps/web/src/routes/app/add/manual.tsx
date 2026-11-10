import { createFileRoute } from '@tanstack/react-router'
import { ManualPage } from '~/features/records/AddPages'
import { clean, oneOf, str } from '~/lib/search-params'

export const Route = createFileRoute('/app/add/manual')({
  validateSearch: (s: Record<string, unknown>) =>
    clean({
      member: str(s.member),
      type: oneOf(s.type, ['prescription', 'test_report', 'bill', 'other'] as const),
    }),
  component: () => {
    const s = Route.useSearch()
    return <ManualPage type={s.type ?? 'prescription'} member={s.member ?? ''} />
  },
})
