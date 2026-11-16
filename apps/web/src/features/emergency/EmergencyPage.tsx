import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { Pencil, QrCode as QrIcon } from 'lucide-react'
import { useState } from 'react'
import { EmergencySkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { buttonClass } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { OnlineButton } from '~/components/ui/OnlineButton'
import { PageContainer } from '~/components/ui/PageContainer'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { OfflineMissing } from '~/lib/offline-store'
import { EmergencyCard } from './EmergencyCard'
import { EmergencyEditor } from './EmergencyEditor'
import { useEmergencyCard } from './queries'

/** In-app emergency card (02 §6.14); works offline from the saved cards. */
export function EmergencyPage({ memberId }: { memberId: string }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const q = useEmergencyCard(memberId)
  const [edit, setEdit] = useState(false)
  return (
    <>
      <AppBar
        title={t('emergency.title')}
        onBack={() =>
          router.history.length > 1
            ? router.history.back()
            : void navigate({ to: '/app/family/$memberId', params: { memberId } })
        }
      />
      <PageContainer className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-6 lg:space-y-0">
        {q.isPending ? (
          <EmergencySkeleton />
        ) : q.isError ? (
          <ErrorState
            message={q.error instanceof OfflineMissing ? t('state.notOffline') : errorMessage(q.error, t)}
            onRetry={() => void q.refetch()}
          />
        ) : (
          <>
            <EmergencyCard card={q.data} />
            <div className="grid gap-2 sm:grid-cols-2 lg:sticky lg:top-24 lg:grid-cols-1">
              <Link
                to="/app/family/$memberId/emergency/qr"
                params={{ memberId }}
                className={cn(buttonClass('primary', 'md', true), 'gap-2')}
              >
                <QrIcon size={20} aria-hidden />
                {t('emergency.showQr')}
              </Link>
              {q.data.canEdit ? (
                <OnlineButton
                  variant="secondary"
                  block
                  icon={<Pencil size={20} aria-hidden />}
                  onClick={() => setEdit(true)}
                >
                  {t('emergency.edit.open')}
                </OnlineButton>
              ) : null}
            </div>
            {q.data.canEdit ? <EmergencyEditor card={q.data} open={edit} onOpenChange={setEdit} /> : null}
          </>
        )}
      </PageContainer>
    </>
  )
}
