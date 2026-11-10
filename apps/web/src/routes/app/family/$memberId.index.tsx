import { createFileRoute } from '@tanstack/react-router'
import { MemberPage } from '~/features/family/MemberPage'
import { MEMBER_TABS } from '~/features/health/MemberTabs'
import { clean, oneOf } from '~/lib/search-params'

export const Route = createFileRoute('/app/family/$memberId/')({
  validateSearch: (s: Record<string, unknown>) => clean({ tab: oneOf(s.tab, MEMBER_TABS) }),
  component: () => <MemberPage memberId={Route.useParams().memberId} tab={Route.useSearch().tab} />,
})
