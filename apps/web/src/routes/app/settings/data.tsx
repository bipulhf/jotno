import { createFileRoute } from '@tanstack/react-router'
import { DataPage } from '~/features/plan/DataPage'

export const Route = createFileRoute('/app/settings/data')({ component: DataPage })
