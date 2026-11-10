import { createFileRoute } from '@tanstack/react-router'
import { ForgotPage } from '~/features/auth/ForgotPage'
import { pageHead } from '~/lib/seo'

export const Route = createFileRoute('/forgot')({
  head: (ctx) => pageHead(ctx, { key: 'forgot', index: false }),
  component: ForgotPage,
})
