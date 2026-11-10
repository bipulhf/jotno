import { createFileRoute } from '@tanstack/react-router'
import { AskPage } from '~/features/ask/AskPage'
import { clean, oneOf, uuid } from '~/lib/search-params'

export const Route = createFileRoute('/app/ask')({
  validateSearch: (s: Record<string, unknown>) =>
    clean({
      mode: oneOf(s.mode, ['chat', 'results'] as const),
      thread: uuid(s.thread),
      selected: uuid(s.selected),
      ref: uuid(s.ref),
    }),
  component: () => <AskPage search={Route.useSearch()} />,
})
