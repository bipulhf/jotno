import { createFileRoute } from '@tanstack/react-router'
import { LegalPage } from '~/features/auth/LegalPage'
import { pageHead } from '~/lib/seo'

export const Route = createFileRoute('/privacy')({
  head: (ctx) => pageHead(ctx, { key: 'privacy', path: '/privacy' }),
  component: () => <LegalPage kind="privacy" />,
})
