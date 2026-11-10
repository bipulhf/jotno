import { createFileRoute } from '@tanstack/react-router'
import { SignupPage } from '~/features/auth/SignupPage'
import { pageHead } from '~/lib/seo'
import { guestOnly } from '~/lib/session-guard'

export const Route = createFileRoute('/signup')({
  beforeLoad: () => guestOnly(),
  head: (ctx) => pageHead(ctx, { key: 'signup', path: '/signup' }),
  component: SignupPage,
})
