import { QueryClientProvider } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { ResetPage } from '~/features/auth/ResetPage'
import { getQueryClient } from '~/lib/query-client'

export const Route = createFileRoute('/reset-password')({
  ssr: false,
  validateSearch: z.object({ token: z.string().default('') }),
  component: () => (
    <QueryClientProvider client={getQueryClient()}>
      <ResetPage token={Route.useSearch().token} />
    </QueryClientProvider>
  ),
})
