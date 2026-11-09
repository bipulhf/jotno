import { QueryClientProvider } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { VerifyEmailPage } from '~/features/auth/VerifyEmailPage'
import { getQueryClient } from '~/lib/query-client'

export const Route = createFileRoute('/verify-email')({
  ssr: false,
  validateSearch: z.object({ token: z.string().default('') }),
  component: () => (
    <QueryClientProvider client={getQueryClient()}>
      <VerifyEmailPage token={Route.useSearch().token} />
    </QueryClientProvider>
  ),
})
