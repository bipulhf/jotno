import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { AppBar } from '~/components/ui/AppBar'
import { useT } from '~/i18n/context'

export const Route = createFileRoute('/app/ask')({
  validateSearch: z.object({ mode: z.enum(['chat', 'results']).optional() }),
  component: Page,
})

function Page() {
  const t = useT()
  return <AppBar title={t('nav.ask')} />
}
