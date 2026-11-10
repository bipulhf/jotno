import { createFileRoute } from '@tanstack/react-router'
import { SharesPage } from '~/features/share/SharesPage'

export const Route = createFileRoute('/app/family/$memberId/shares')({
  component: () => <SharesPage memberId={Route.useParams().memberId} />,
})
