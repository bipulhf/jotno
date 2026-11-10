import { createFileRoute } from '@tanstack/react-router'
import { FamilyPage } from '~/features/family/FamilyPage'

/** Old link target: the Family page with the add-member modal open. */
export const Route = createFileRoute('/app/family/add')({ component: () => <FamilyPage adding /> })
