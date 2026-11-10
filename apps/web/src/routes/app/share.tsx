import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { ShareFlow } from '~/features/share/ShareFlow'

export const Route = createFileRoute('/app/share')({
  validateSearch: z.object({
    member: z.string().uuid(),
    record: z.string().uuid().optional(),
    episode: z.string().uuid().optional(),
  }),
  component: function SharePage() {
    const s = Route.useSearch()
    return <ShareFlow memberId={s.member} recordId={s.record} episodeId={s.episode} />
  },
})
