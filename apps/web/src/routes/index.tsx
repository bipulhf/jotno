import { createFileRoute } from '@tanstack/react-router'
import { LandingPage } from '~/features/site/LandingPage'
import { loadPublicPlans } from '~/features/site/plans-loader'

/** Bangla by default on a first visit; the landing's language toggle switches to English. */
export const Route = createFileRoute('/')({
  loader: loadPublicPlans,
  component: () => <LandingPage plans={Route.useLoaderData()} />,
})
