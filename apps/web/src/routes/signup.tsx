import { createFileRoute } from '@tanstack/react-router'
import { SignupPage } from '~/features/auth/SignupPage'

export const Route = createFileRoute('/signup')({
  head: () => ({ meta: [{ title: 'Jotno — Sign up' }] }),
  component: SignupPage,
})
