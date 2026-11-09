import { createFileRoute } from '@tanstack/react-router'
import { CapturePage } from '~/features/capture/CapturePage'

export const Route = createFileRoute('/app/capture')({ component: CapturePage })
