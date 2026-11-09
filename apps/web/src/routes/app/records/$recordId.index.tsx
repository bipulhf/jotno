import { createFileRoute } from '@tanstack/react-router'
import { RecordDetailPage } from '~/features/records/RecordDetailPage'

export const Route = createFileRoute('/app/records/$recordId/')({
  component: () => <RecordDetailPage recordId={Route.useParams().recordId} />,
})
