import { createFileRoute } from '@tanstack/react-router'
import { AppBar } from '~/components/ui/AppBar'
import { useT } from '~/i18n/context'

export const Route = createFileRoute('/app/')({ component: HomePage })

function HomePage() {
  const t = useT()
  return (
    <>
      <AppBar title={t('nav.home')} />
      <div className="mx-auto max-w-[1200px] px-4 py-4" />
    </>
  )
}
