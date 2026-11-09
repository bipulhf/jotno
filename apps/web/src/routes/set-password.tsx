import { e164ToLocal } from '@jotno/shared/phone'
import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { SetPasswordPage } from '~/features/auth/SetPasswordPage'
import { useT } from '~/i18n/context'
import { meQuery } from '~/lib/queries'
import { getQueryClient } from '~/lib/query-client'

export const Route = createFileRoute('/set-password')({
  ssr: false,
  component: () => (
    <QueryClientProvider client={getQueryClient()}>
      <Gate />
    </QueryClientProvider>
  ),
})

function Gate() {
  const t = useT()
  const me = useQuery(meQuery)
  if (me.isPending) return <ListSkeleton rows={2} label={t('state.loading')} />
  if (me.isError) {
    window.location.assign('/login')
    return null
  }
  return <SetPasswordPage phoneLocal={me.data.user.mustChangePassword ? e164ToLocal(me.data.user.phone) : null} />
}
