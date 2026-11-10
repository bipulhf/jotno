import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { PayPage } from '~/features/plan/PayPage'

export const Route = createFileRoute('/app/settings/plan/pay')({
  validateSearch: z.object({ plan: z.string().min(1).max(20).default('plus') }),
  component: () => <PayPage planCode={Route.useSearch().plan} />,
})
