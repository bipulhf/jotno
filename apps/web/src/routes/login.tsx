import { createFileRoute } from '@tanstack/react-router'
import { LoginPage } from '~/features/auth/LoginPage'
import { clean, str } from '~/lib/search-params'
import { pageHead } from '~/lib/seo'
import { guestOnly } from '~/lib/session-guard'

export const Route = createFileRoute('/login')({
  validateSearch: (s: Record<string, unknown>) => clean({ next: str(s.next) }),
  // already signed in: straight to the app
  beforeLoad: ({ search }) => guestOnly(search.next),
  head: (ctx) => pageHead(ctx, { key: 'login', path: '/login' }),
  component: () => <LoginPage next={Route.useSearch().next} />,
})
