import { createFileRoute } from '@tanstack/react-router'
import { RemindersPage } from '~/features/reminders/RemindersPage'

export const Route = createFileRoute('/app/reminders')({ component: RemindersPage })
