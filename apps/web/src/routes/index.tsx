import { createFileRoute } from '@tanstack/react-router'
import { FAQ_KEYS } from '~/features/site/Faq'
import { LandingPage } from '~/features/site/LandingPage'
import { loadPublicPlans } from '~/features/site/plans-loader'
import { faqJsonLd, homeJsonLd, localeOf, pageHead } from '~/lib/seo'

/** Bangla by default on a first visit; the landing's language toggle switches to English. */
export const Route = createFileRoute('/')({
  loader: loadPublicPlans,
  head: (ctx) =>
    pageHead(ctx, {
      key: 'home',
      path: '/',
      titleAsIs: true,
      jsonLd: [...homeJsonLd(localeOf(ctx)), faqJsonLd(localeOf(ctx), FAQ_KEYS)],
    }),
  component: () => <LandingPage plans={Route.useLoaderData()} />,
})
