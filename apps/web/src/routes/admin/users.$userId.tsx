import { createFileRoute } from '@tanstack/react-router'
import { UserDetailPage } from '~/features/admin/UserDetailPage'

export const Route = createFileRoute('/admin/users/$userId')({
  component: () => <UserDetailPage userId={Route.useParams().userId} />,
})
