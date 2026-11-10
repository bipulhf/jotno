import { QueryClientProvider } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ResetPage } from '~/features/auth/ResetPage'
import { getQueryClient } from '~/lib/query-client'
import { clean, str } from '~/lib/search-params'
import { pageHead } from '~/lib/seo'

export const Route = createFileRoute('/reset-password')({
  ssr: false,
  head: (ctx) => pageHead(ctx, { key: 'reset', index: false }),
  validateSearch: (s: Record<string, unknown>) => clean({ token: str(s.token) }),
  component: () => (
    <QueryClientProvider client={getQueryClient()}>
      <ResetPage token={Route.useSearch().token ?? ''} />
    </QueryClientProvider>
  ),
})
