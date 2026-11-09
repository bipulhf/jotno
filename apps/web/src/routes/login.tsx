import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { LoginPage } from '~/features/auth/LoginPage'

export const Route = createFileRoute('/login')({
  validateSearch: z.object({ next: z.string().optional() }),
  head: () => ({ meta: [{ title: 'Jotno — Log in' }] }),
  component: () => <LoginPage next={Route.useSearch().next} />,
})
