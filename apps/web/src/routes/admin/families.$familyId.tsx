import { createFileRoute } from '@tanstack/react-router'
import { FamilyDetailPage } from '~/features/admin/FamilyDetailPage'

export const Route = createFileRoute('/admin/families/$familyId')({
  component: () => <FamilyDetailPage familyId={Route.useParams().familyId} />,
})
