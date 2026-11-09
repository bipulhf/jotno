import { createFileRoute } from '@tanstack/react-router'
import { LandingPage, LanguagePick } from '~/features/auth/LandingPage'

export const Route = createFileRoute('/')({ component: Index })

function Index() {
  const { localeChosen } = Route.useRouteContext()
  return localeChosen ? <LandingPage /> : <LanguagePick />
}
