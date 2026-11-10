import { createFileRoute } from '@tanstack/react-router'
import { LabTestsPage } from '~/features/admin/LabTestsPage'

export const Route = createFileRoute('/admin/lab-tests')({ component: LabTestsPage })
