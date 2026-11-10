import { createFileRoute } from '@tanstack/react-router'
import { LandingPage } from '~/features/auth/LandingPage'

/** Bangla by default on a first visit; the landing's language toggle switches to English. */
export const Route = createFileRoute('/')({ component: LandingPage })
