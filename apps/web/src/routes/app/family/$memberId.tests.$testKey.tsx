import { createFileRoute } from '@tanstack/react-router'
import { LabTrendPage } from '~/features/health/LabTrendPage'

export const Route = createFileRoute('/app/family/$memberId/tests/$testKey')({
  component: () => {
    const p = Route.useParams()
    return <LabTrendPage memberId={p.memberId} testKey={p.testKey} />
  },
})
