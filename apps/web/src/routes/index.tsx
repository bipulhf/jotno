import { createFileRoute } from '@tanstack/react-router'
import { useT } from '~/i18n/context'

export const Route = createFileRoute('/')({ component: Landing })

function Landing() {
  const t = useT()
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-6 px-4 text-center"
    >
      <img src="/icons/logo-192.webp" alt="" width={120} height={144} />
      <h1 className="text-2xl font-semibold text-heading">{t('app.name')}</h1>
      <p className="text-md text-ink-2">{t('app.tagline')}</p>
    </main>
  )
}
