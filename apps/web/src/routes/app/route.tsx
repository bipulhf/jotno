import { createFileRoute, redirect } from '@tanstack/react-router'
import { AppShell } from '~/components/shell/AppShell'
import { ApiError } from '~/lib/api'
import { meQuery } from '~/lib/queries'
import { getQueryClient } from '~/lib/query-client'
import { pageHead } from '~/lib/seo'

export const Route = createFileRoute('/app')({
  ssr: false,
  head: (ctx) => pageHead(ctx, { key: 'app', index: false }),
  beforeLoad: async ({ location }) => {
    try {
      const me = await getQueryClient().ensureQueryData(meQuery)
      if (me.user.mustChangePassword) throw redirect({ to: '/set-password' })
      return { me }
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) throw redirect({ to: '/login', search: { next: location.href } })
      if (e instanceof ApiError && e.code === 'PASSWORD_CHANGE_REQUIRED') throw redirect({ to: '/set-password' })
      throw e
    }
  },
  component: AppShell,
})
