import type { ReactNode } from 'react'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'

/** Frame for the public website: floating navigation, full-width content, footer with a closing CTA. */
export function SiteShell({ children, cta = true }: { children: ReactNode; cta?: boolean }) {
  return (
    <div id="top" className="flex min-h-dvh flex-col bg-bg">
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter cta={cta} />
    </div>
  )
}
