import { QueryClientProvider } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { VerifyEmailPage } from '~/features/auth/VerifyEmailPage'
import { getQueryClient } from '~/lib/query-client'
import { clean, str } from '~/lib/search-params'

export const Route = createFileRoute('/verify-email')({
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => clean({ token: str(s.token) }),
  component: () => (
    <QueryClientProvider client={getQueryClient()}>
      <VerifyEmailPage token={Route.useSearch().token ?? ''} />
    </QueryClientProvider>
  ),
})
