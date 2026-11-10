import { createFileRoute, redirect } from '@tanstack/react-router'
import { AdminShell } from '~/features/admin/AdminShell'
import { ApiError } from '~/lib/api'
import { meQuery } from '~/lib/queries'
import { getQueryClient } from '~/lib/query-client'

/** `/admin`: platform admins only; everyone else goes back to the app (or to login). */
export const Route = createFileRoute('/admin')({
  ssr: false,
  beforeLoad: async ({ location }) => {
    try {
      const me = await getQueryClient().ensureQueryData(meQuery)
      if (me.user.mustChangePassword) throw redirect({ to: '/set-password' })
      if (!me.user.isPlatformAdmin) throw redirect({ to: '/app' })
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) throw redirect({ to: '/login', search: { next: location.href } })
      throw e
    }
  },
  head: () => ({ meta: [{ title: 'Jotno admin' }, { name: 'robots', content: 'noindex, nofollow' }] }),
  component: AdminShell,
})
