import { RECORD_TYPES } from '@jotno/shared/schemas/records'
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { RecordsPage } from '~/features/records/RecordsPage'

export const Route = createFileRoute('/app/records/')({
  validateSearch: z.object({
    member: z.string().optional(),
    type: z.enum(RECORD_TYPES).optional(),
    view: z.enum(['timeline', 'episodes']).optional(),
    selected: z.string().optional(),
  }),
  component: () => <RecordsPage search={Route.useSearch()} />,
})
