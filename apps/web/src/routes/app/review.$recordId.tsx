import { createFileRoute } from '@tanstack/react-router'
import { ReviewPage } from '~/features/review/ReviewPage'

export const Route = createFileRoute('/app/review/$recordId')({
  component: () => <ReviewPage recordId={Route.useParams().recordId} />,
})
