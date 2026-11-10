import { createFileRoute } from '@tanstack/react-router'
import { ForgotPage } from '~/features/auth/ForgotPage'
import { pageHead } from '~/lib/seo'
import { guestOnly } from '~/lib/session-guard'

export const Route = createFileRoute('/forgot')({
  beforeLoad: () => guestOnly(),
  head: (ctx) => pageHead(ctx, { key: 'forgot', index: false }),
  component: ForgotPage,
})
