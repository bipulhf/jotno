import { createFileRoute } from '@tanstack/react-router'
import { LegalPage } from '~/features/auth/LegalPage'
import { pageHead } from '~/lib/seo'

export const Route = createFileRoute('/terms')({
  head: (ctx) => pageHead(ctx, { key: 'terms', path: '/terms' }),
  component: () => <LegalPage kind="terms" />,
})
