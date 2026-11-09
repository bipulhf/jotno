import { createFileRoute } from '@tanstack/react-router'
import { EpisodePage } from '~/features/records/EpisodePage'

export const Route = createFileRoute('/app/records/episodes/$episodeId')({
  component: () => <EpisodePage episodeId={Route.useParams().episodeId} />,
})
