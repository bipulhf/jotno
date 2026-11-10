import { createFileRoute } from '@tanstack/react-router'
import { AppLockSettings } from '~/features/lock/AppLockSettings'

export const Route = createFileRoute('/app/settings/lock')({ component: AppLockSettings })
