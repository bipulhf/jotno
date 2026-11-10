import type { PublicEmergencyDto } from '@jotno/shared/types/sharing'
import { createFileRoute } from '@tanstack/react-router'
import { PublicEmergencyPage } from '~/features/emergency/PublicEmergencyPage'
import { translate } from '~/i18n/runtime'
import { publicGet } from '~/lib/public-api'
import { localeOf, pageTitle } from '~/lib/seo'

export const Route = createFileRoute('/e/$token')({
  loader: async ({ params }): Promise<PublicEmergencyDto | null> =>
    (await publicGet<PublicEmergencyDto>(`/emergency/${encodeURIComponent(params.token)}`)).body,
  staleTime: Number.POSITIVE_INFINITY,
  head: (ctx) => ({
    meta: [
      { title: pageTitle(localeOf(ctx), translate(localeOf(ctx), 'seo.emergency.title')) },
      { name: 'robots', content: 'noindex, nofollow' },
      { name: 'referrer', content: 'no-referrer' },
    ],
  }),
  component: function EmergencyPublic() {
    return <PublicEmergencyPage card={Route.useLoaderData()} />
  },
})
