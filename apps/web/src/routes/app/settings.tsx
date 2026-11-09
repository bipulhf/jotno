import { createFileRoute } from '@tanstack/react-router'
import { AppBar } from '~/components/ui/AppBar'
import { useT } from '~/i18n/context'

export const Route = createFileRoute('/app/settings')({ component: Page })

function Page() {
  const t = useT()
  return <AppBar title={t('nav.settings')} />
}
