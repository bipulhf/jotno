import { createFileRoute } from '@tanstack/react-router'
import { BugReportsPage } from '~/features/admin/BugReportsPage'

export const Route = createFileRoute('/admin/bugs')({ component: BugReportsPage })
