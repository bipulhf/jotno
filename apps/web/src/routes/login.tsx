import { createFileRoute } from '@tanstack/react-router'
import { LoginPage } from '~/features/auth/LoginPage'
import { clean, str } from '~/lib/search-params'

export const Route = createFileRoute('/login')({
  validateSearch: (s: Record<string, unknown>) => clean({ next: str(s.next) }),
  head: () => ({ meta: [{ title: 'Jotno — Log in' }] }),
  component: () => <LoginPage next={Route.useSearch().next} />,
})
