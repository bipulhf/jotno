import { createFileRoute } from '@tanstack/react-router'
import { EditRecordPage } from '~/features/records/EditRecordPage'

export const Route = createFileRoute('/app/records/$recordId/edit')({
  component: () => <EditRecordPage recordId={Route.useParams().recordId} />,
})
