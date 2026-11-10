import { createFileRoute } from '@tanstack/react-router'
import { PricingPage } from '~/features/site/PricingPage'
import { loadPublicPlans } from '~/features/site/plans-loader'
import { faqJsonLd, localeOf, pageHead } from '~/lib/seo'

export const Route = createFileRoute('/pricing')({
  loader: loadPublicPlans,
  head: (ctx) =>
    pageHead(ctx, {
      key: 'pricing',
      path: '/pricing',
      jsonLd: [faqJsonLd(localeOf(ctx), ['pay', 'members', 'safe', 'offline'])],
    }),
  component: () => <PricingPage plans={Route.useLoaderData()} />,
})
