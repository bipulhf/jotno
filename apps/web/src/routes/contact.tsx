import { createFileRoute } from '@tanstack/react-router'
import { ContactPage } from '~/features/site/ContactPage'
import { pageHead } from '~/lib/seo'

export const Route = createFileRoute('/contact')({
  head: (ctx) => pageHead(ctx, { key: 'contact', path: '/contact' }),
  component: ContactPage,
})
