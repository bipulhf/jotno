import { e164ToLocal } from '@jotno/shared/phone'
import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { FormSkeleton } from '~/components/skeletons/AppSkeletons'
import { SetPasswordPage } from '~/features/auth/SetPasswordPage'
import { useT } from '~/i18n/context'
import { meQuery } from '~/lib/queries'
import { getQueryClient } from '~/lib/query-client'
import { pageHead } from '~/lib/seo'

export const Route = createFileRoute('/set-password')({
  ssr: false,
  head: (ctx) => pageHead(ctx, { key: 'setPassword', index: false }),
  component: () => (
    <QueryClientProvider client={getQueryClient()}>
      <Gate />
    </QueryClientProvider>
  ),
})

function Gate() {
  const t = useT()
  const me = useQuery(meQuery)
  if (me.isPending) return <FormSkeleton fields={2} />
  if (me.isError) {
    window.location.assign('/login')
    return null
  }
  return <SetPasswordPage phoneLocal={me.data.user.mustChangePassword ? e164ToLocal(me.data.user.phone) : null} />
}
