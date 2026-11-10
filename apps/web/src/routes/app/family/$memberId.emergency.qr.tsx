import { createFileRoute } from '@tanstack/react-router'
import { EmergencyQrPage } from '~/features/emergency/EmergencyQrPage'

export const Route = createFileRoute('/app/family/$memberId/emergency/qr')({
  component: () => <EmergencyQrPage memberId={Route.useParams().memberId} />,
})
