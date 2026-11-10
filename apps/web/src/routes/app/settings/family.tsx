import { createFileRoute } from '@tanstack/react-router'
import { FamilyLifecyclePage } from '~/features/plan/FamilyLifecyclePage'

export const Route = createFileRoute('/app/settings/family')({ component: FamilyLifecyclePage })
