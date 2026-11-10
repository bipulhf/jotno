import { createFileRoute } from '@tanstack/react-router'
import { LoginPage } from '~/features/auth/LoginPage'
import { clean, str } from '~/lib/search-params'
import { pageHead } from '~/lib/seo'

export const Route = createFileRoute('/login')({
  validateSearch: (s: Record<string, unknown>) => clean({ next: str(s.next) }),
  head: (ctx) => pageHead(ctx, { key: 'login', path: '/login' }),
  component: () => <LoginPage next={Route.useSearch().next} />,
})
