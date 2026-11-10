import { createFileRoute } from '@tanstack/react-router'
import { SignupPage } from '~/features/auth/SignupPage'
import { pageHead } from '~/lib/seo'

export const Route = createFileRoute('/signup')({
  head: (ctx) => pageHead(ctx, { key: 'signup', path: '/signup' }),
  component: SignupPage,
})
