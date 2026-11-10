import { RECORD_TYPES } from '@jotno/shared/record-types'
import { createFileRoute } from '@tanstack/react-router'
import { RecordsPage } from '~/features/records/RecordsPage'
import { clean, oneOf, str } from '~/lib/search-params'

export const Route = createFileRoute('/app/records/')({
  validateSearch: (s: Record<string, unknown>) =>
    clean({
      member: str(s.member),
      type: oneOf(s.type, RECORD_TYPES),
      view: oneOf(s.view, ['timeline', 'episodes'] as const),
      selected: str(s.selected),
    }),
  component: () => <RecordsPage search={Route.useSearch()} />,
})
