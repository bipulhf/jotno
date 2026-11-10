import { createFileRoute } from '@tanstack/react-router'
import { ContactPage } from '~/features/site/ContactPage'

export const Route = createFileRoute('/contact')({
  head: () => ({ meta: [{ title: 'Jotno · Contact' }] }),
  component: ContactPage,
})
