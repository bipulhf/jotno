import { createFileRoute } from '@tanstack/react-router'
import { EditMemberPage } from '~/features/family/EditMemberPage'

export const Route = createFileRoute('/app/family/$memberId/edit')({
  component: () => <EditMemberPage memberId={Route.useParams().memberId} />,
})
