import { createFileRoute } from '@tanstack/react-router'
import { DrugsPage } from '~/features/admin/DrugsPage'

export const Route = createFileRoute('/admin/drugs')({ component: DrugsPage })
