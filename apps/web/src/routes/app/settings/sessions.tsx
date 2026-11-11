import { createFileRoute, redirect } from '@tanstack/react-router'

/** Old page address: this now opens as a sheet over settings. */
export const Route = createFileRoute('/app/settings/sessions')({
  beforeLoad: () => {
    throw redirect({ to: '/app/settings', search: { sheet: 'sessions' }, replace: true })
  },
})
