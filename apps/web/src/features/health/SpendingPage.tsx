import { useNavigate, useRouter } from '@tanstack/react-router'
import { AppBar } from '~/components/ui/AppBar'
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
      <div className="w-full px-4 py-4 md:px-6 lg:px-8">
        <SpendingView />
      </div>
    </>
  )
}
