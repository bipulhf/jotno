import { createFileRoute } from '@tanstack/react-router'
import { LegalPage } from '~/features/auth/LegalPage'

export const Route = createFileRoute('/terms')({ component: () => <LegalPage kind="terms" /> })
