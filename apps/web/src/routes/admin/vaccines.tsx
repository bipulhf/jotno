import { createFileRoute } from '@tanstack/react-router'
import { VaccinesPage } from '~/features/admin/VaccinesPage'

export const Route = createFileRoute('/admin/vaccines')({ component: VaccinesPage })
