import { createFileRoute } from '@tanstack/react-router'
import { AddMemberPage } from '~/features/family/AddMemberPage'

export const Route = createFileRoute('/app/family/add')({ component: AddMemberPage })
