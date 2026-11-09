import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { VaccinePage } from '~/features/records/AddPages'

export const Route = createFileRoute('/app/add/vaccine')({
  validateSearch: z.object({ member: z.string() }),
  component: () => <VaccinePage member={Route.useSearch().member} />,
})
