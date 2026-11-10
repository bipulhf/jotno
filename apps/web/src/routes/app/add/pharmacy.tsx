import { createFileRoute } from '@tanstack/react-router'
import { PharmacyPage } from '~/features/records/AddPages'
import { clean, str } from '~/lib/search-params'

export const Route = createFileRoute('/app/add/pharmacy')({
  validateSearch: (s: Record<string, unknown>) => clean({ member: str(s.member) }),
  component: () => <PharmacyPage member={Route.useSearch().member ?? ''} />,
})
