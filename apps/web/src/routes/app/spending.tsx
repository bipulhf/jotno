import { createFileRoute } from '@tanstack/react-router'
import { SpendingPage } from '~/features/health/SpendingPage'

export const Route = createFileRoute('/app/spending')({ component: SpendingPage })
