import { createFileRoute } from '@tanstack/react-router'
import { ChangePasswordPage } from '~/features/settings/ChangePasswordPage'

export const Route = createFileRoute('/app/settings/password')({ component: ChangePasswordPage })
