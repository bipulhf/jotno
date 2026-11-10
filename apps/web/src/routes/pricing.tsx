import { createFileRoute } from '@tanstack/react-router'
import { PricingPage } from '~/features/site/PricingPage'
import { loadPublicPlans } from '~/features/site/plans-loader'

export const Route = createFileRoute('/pricing')({
  loader: loadPublicPlans,
  head: () => ({ meta: [{ title: 'Jotno · Pricing' }] }),
  component: () => <PricingPage plans={Route.useLoaderData()} />,
})
