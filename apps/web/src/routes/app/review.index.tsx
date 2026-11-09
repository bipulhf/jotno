import { createFileRoute } from '@tanstack/react-router'
import { InboxPage } from '~/features/records/InboxPage'

export const Route = createFileRoute('/app/review/')({ component: InboxPage })
