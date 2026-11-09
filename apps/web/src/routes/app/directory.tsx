import { createFileRoute } from '@tanstack/react-router'
import { DirectoryPage } from '~/features/health/DirectoryPage'

export const Route = createFileRoute('/app/directory')({ component: DirectoryPage })
