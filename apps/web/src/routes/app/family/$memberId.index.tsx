import { createFileRoute } from '@tanstack/react-router'
import { MemberPage } from '~/features/family/MemberPage'

export const Route = createFileRoute('/app/family/$memberId/')({
  component: () => <MemberPage memberId={Route.useParams().memberId} />,
})
