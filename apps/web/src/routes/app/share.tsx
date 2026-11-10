import { createFileRoute } from '@tanstack/react-router'
import { ShareFlow } from '~/features/share/ShareFlow'
import { clean, uuid } from '~/lib/search-params'

export const Route = createFileRoute('/app/share')({
  validateSearch: (s: Record<string, unknown>) => ({
    member: uuid(s.member) ?? '',
    ...clean({ record: uuid(s.record), episode: uuid(s.episode) }),
  }),
  component: function SharePage() {
    const s = Route.useSearch()
    return <ShareFlow memberId={s.member} recordId={s.record} episodeId={s.episode} />
  },
})
