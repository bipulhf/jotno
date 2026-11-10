import { createFileRoute } from '@tanstack/react-router'
import { EmergencyPage } from '~/features/emergency/EmergencyPage'

export const Route = createFileRoute('/app/family/$memberId/emergency/')({
  component: () => <EmergencyPage memberId={Route.useParams().memberId} />,
})
