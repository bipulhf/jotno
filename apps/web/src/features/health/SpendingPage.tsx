import { useNavigate, useRouter } from '@tanstack/react-router'
import { AppBar } from '~/components/ui/AppBar'
import { PageContainer } from '~/components/ui/PageContainer'
import { useT } from '~/i18n/context'
import { SpendingView } from './SpendingView'

/** Family-wide spending (02 §6.11). */
export function SpendingPage() {
  const t = useT()
  const navigate = useNavigate()
  const router = useRouter()
  return (
    <>
      <AppBar
        title={t('health.spend.title')}
        onBack={() => (router.history.length > 1 ? router.history.back() : void navigate({ to: '/app/family' }))}
      />
      <PageContainer size="default">
        <SpendingView />
      </PageContainer>
    </>
  )
}
