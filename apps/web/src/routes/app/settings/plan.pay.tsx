import { createFileRoute } from '@tanstack/react-router'
import { PayPage } from '~/features/plan/PayPage'
import { clean, str } from '~/lib/search-params'

export const Route = createFileRoute('/app/settings/plan/pay')({
  validateSearch: (s: Record<string, unknown>) => clean({ plan: str(s.plan)?.slice(0, 20) }),
  component: () => <PayPage planCode={Route.useSearch().plan || 'plus'} />,
})
