import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { ManualPage } from '~/features/records/AddPages'

export const Route = createFileRoute('/app/add/manual')({
  validateSearch: z.object({
    member: z.string(),
    type: z.enum(['prescription', 'test_report', 'bill', 'other']).default('prescription'),
  }),
  component: () => {
    const s = Route.useSearch()
    return <ManualPage type={s.type} member={s.member} />
  },
})
