import type { PublicEmergencyDto } from '@jotno/shared/types/sharing'
import { createFileRoute } from '@tanstack/react-router'
import { PublicEmergencyPage } from '~/features/emergency/PublicEmergencyPage'
import { publicGet } from '~/lib/public-api'

export const Route = createFileRoute('/e/$token')({
  loader: async ({ params }): Promise<PublicEmergencyDto | null> =>
    (await publicGet<PublicEmergencyDto>(`/emergency/${encodeURIComponent(params.token)}`)).body,
  staleTime: Number.POSITIVE_INFINITY,
  head: () => ({
    meta: [
      { title: 'Emergency information · জরুরি তথ্য' },
      { name: 'robots', content: 'noindex, nofollow' },
      { name: 'referrer', content: 'no-referrer' },
    ],
  }),
  component: function EmergencyPublic() {
    return <PublicEmergencyPage card={Route.useLoaderData()} />
  },
})
