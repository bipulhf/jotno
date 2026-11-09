import { createFileRoute } from '@tanstack/react-router'
import { OnboardingPage } from '~/features/home/OnboardingPage'

export const Route = createFileRoute('/app/onboarding')({ component: OnboardingPage })
