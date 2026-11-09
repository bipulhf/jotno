import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { LanguageToggle } from '~/components/ui/LanguageToggle'
import { useT } from '~/i18n/context'

/** Frame for public pages: logo, language toggle, centred single column. */
export function PublicShell({
  title,
  children,
  wide = false,
}: {
  title?: string
  children: ReactNode
  wide?: boolean
}) {
  const t = useT()
  return (
    <div className="min-h-dvh bg-bg">
      <header className="pt-safe mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="flex min-h-12 items-center gap-2">
          <img src="/icons/logo-96.webp" alt="" width={34} height={40} className="h-10 w-auto" />
          <span className="hidden font-heading text-xl font-semibold text-heading min-[400px]:inline">
            {t('app.name')}
          </span>
        </Link>
        <LanguageToggle className="w-40" />
      </header>
      <main id="main" className={wide ? 'mx-auto max-w-5xl px-4 pb-10' : 'mx-auto max-w-md px-4 pb-10'}>
        {title ? <h1 className="mt-2 mb-6 text-xl font-semibold">{title}</h1> : null}
        {children}
      </main>
    </div>
  )
}
