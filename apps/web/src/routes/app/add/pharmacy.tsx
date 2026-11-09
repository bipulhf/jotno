import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { PharmacyPage } from '~/features/records/AddPages'

export const Route = createFileRoute('/app/add/pharmacy')({
  validateSearch: z.object({ member: z.string() }),
  component: () => <PharmacyPage member={Route.useSearch().member} />,
})
