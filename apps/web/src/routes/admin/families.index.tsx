import { createFileRoute } from '@tanstack/react-router'
import { FamiliesPage } from '~/features/admin/FamiliesPage'

export const Route = createFileRoute('/admin/families/')({ component: FamiliesPage })
