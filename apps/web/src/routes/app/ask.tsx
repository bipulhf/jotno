import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { AskPage } from '~/features/ask/AskPage'

export const Route = createFileRoute('/app/ask')({
  validateSearch: z.object({ mode: z.enum(['chat', 'results']).optional(), thread: z.string().uuid().optional() }),
  component: () => <AskPage search={Route.useSearch()} />,
})
