import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { MemberPage } from '~/features/family/MemberPage'
import { MEMBER_TABS } from '~/features/health/MemberTabs'

export const Route = createFileRoute('/app/family/$memberId/')({
  validateSearch: z.object({ tab: z.enum(MEMBER_TABS).optional() }),
  component: () => <MemberPage memberId={Route.useParams().memberId} tab={Route.useSearch().tab} />,
})
