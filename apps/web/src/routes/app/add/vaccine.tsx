import { createFileRoute } from '@tanstack/react-router'
import { VaccinePage } from '~/features/records/AddPages'
import { clean, str } from '~/lib/search-params'

export const Route = createFileRoute('/app/add/vaccine')({
  validateSearch: (s: Record<string, unknown>) => clean({ member: str(s.member) }),
  component: () => <VaccinePage member={Route.useSearch().member ?? ''} />,
})
