import type { PublicShareDto } from '@jotno/shared/types/sharing'
import { createFileRoute } from '@tanstack/react-router'
import { PublicSharePage } from '~/features/share/PublicSharePage'
import { translate } from '~/i18n/runtime'
import { publicGet } from '~/lib/public-api'
import { localeOf, pageTitle } from '~/lib/seo'

export const Route = createFileRoute('/s/$token')({
  loader: async ({ params }): Promise<PublicShareDto> =>
    (await publicGet<PublicShareDto>(`/shares/${encodeURIComponent(params.token)}`)).body ?? { status: 'expired' },
  staleTime: Number.POSITIVE_INFINITY,
  head: (ctx) => ({
    meta: [
      { title: pageTitle(localeOf(ctx), translate(localeOf(ctx), 'seo.share.title')) },
      { name: 'robots', content: 'noindex, nofollow' },
      { name: 'referrer', content: 'no-referrer' },
    ],
  }),
  component: function SharePage() {
    return <PublicSharePage data={Route.useLoaderData()} token={Route.useParams().token} />
  },
})
