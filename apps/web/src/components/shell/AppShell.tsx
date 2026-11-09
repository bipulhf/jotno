import { QueryClientProvider } from '@tanstack/react-query'
import { Outlet, useRouterState } from '@tanstack/react-router'
import { useState } from 'react'
import { OfflineBanner } from '~/components/ui/OfflineBanner'
import { getQueryClient } from '~/lib/query-client'
import { AddSheet } from './AddSheet'
import { AppNav } from './AppNav'

/** Authenticated app frame: navigation (bottom/rail/sidebar), offline banner, add sheet. */
export function AppShell() {
  const [addOpen, setAddOpen] = useState(false)
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const hideNav = /\/(review\/[^/]+|capture|lock)/.test(pathname)
  return (
    <QueryClientProvider client={getQueryClient()}>
      <div className="min-h-dvh md:pl-[72px] lg:pl-60">
        <OfflineBanner />
        <main id="main" className={hideNav ? '' : 'pb-nav md:pb-8'}>
          <Outlet />
        </main>
      </div>
      <AppNav onAdd={() => setAddOpen(true)} hidden={hideNav} />
      <AddSheet open={addOpen} onOpenChange={setAddOpen} onPick={() => setAddOpen(false)} />
    </QueryClientProvider>
  )
}
