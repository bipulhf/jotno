import type { ReactNode } from 'react'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'

/** Frame for the public website: floating navigation, full-width content, footer with a closing CTA. */
export function SiteShell({ children, cta = true }: { children: ReactNode; cta?: boolean }) {
  return (
    <div id="top" className="min-h-dvh bg-bg">
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter cta={cta} />
    </div>
  )
}
