import type { EmergencyCardDto } from '@jotno/shared/types/sharing'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { CreditCard, RefreshCw, Smartphone, Sun } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { toast } from 'sonner'
import { EmergencySkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { ErrorState } from '~/components/ui/ErrorState'
import { OnlineButton } from '~/components/ui/OnlineButton'
import { Skeleton } from '~/components/ui/Skeleton'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { OfflineMissing } from '~/lib/offline-store'
import { ek, useEmergencyCard } from './queries'

const QrCode = lazy(async () => ({ default: (await import('~/components/ui/QrCode')).QrCode }))

/** Emergency QR (02 §6.14): QR at max size, brightness hint, downloads, turn off, change QR. */
export function EmergencyQrPage({ memberId }: { memberId: string }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const qc = useQueryClient()
  const q = useEmergencyCard(memberId)
  const [busy, setBusy] = useState<null | 'on' | 'off' | 'rotate' | 'wall' | 'wallet'>(null)
  const [confirm, setConfirm] = useState<null | 'off' | 'rotate'>(null)

  const call = async (kind: 'on' | 'off' | 'rotate') => {
    setBusy(kind)
    try {
      const card =
        kind === 'rotate'
          ? await api.post<EmergencyCardDto>(`/members/${memberId}/emergency/rotate`)
          : await api.put<EmergencyCardDto>(`/members/${memberId}/emergency/public`, { enabled: kind === 'on' })
      qc.setQueryData(ek.card(memberId), card)
      await qc.invalidateQueries({ queryKey: ek.all })
      toast.success(t(`emergency.qr.done.${kind}`))
      setConfirm(null)
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(null)
    }
  }

  const save = async (kind: 'wall' | 'wallet') => {
    const card = q.data
    if (!card?.publicUrl) return
    setBusy(kind)
    try {
      const img = await import('~/lib/emergency-images')
      const labels = {
        title: t('emergency.img.title'),
        blood: t('emergency.img.blood'),
        allergies: t('emergency.img.allergies'),
        none: t('emergency.img.none'),
        scan: t('emergency.img.scan'),
        call: t('emergency.img.call'),
      }
      const blob =
        kind === 'wall'
          ? await img.wallpaperPng(card, card.publicUrl, labels)
          : await img.walletCardPng(card, card.publicUrl, labels)
      const slug = card.name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()
      img.download(blob, `jotno-emergency-${slug}-${kind === 'wall' ? 'wallpaper' : 'wallet-card'}.png`)
    } catch {
      toast.error(t('errors.INTERNAL'))
    } finally {
      setBusy(null)
    }
  }

  const card = q.data
  return (
    <>
      <AppBar
        title={t('emergency.qr.title')}
        onBack={() =>
          router.history.length > 1
            ? router.history.back()
            : void navigate({ to: '/app/family/$memberId/emergency', params: { memberId } })
        }
      />
      <div className="mx-auto max-w-[480px] space-y-5 px-4 py-4">
        {q.isPending ? (
          <EmergencySkeleton />
        ) : q.isError || !card ? (
          <ErrorState
            message={q.error instanceof OfflineMissing ? t('state.notOffline') : errorMessage(q.error, t)}
            onRetry={() => void q.refetch()}
          />
        ) : !card.publicEnabled || !card.publicUrl ? (
          <div className="space-y-4 rounded-card border border-line bg-surface p-4">
            <h2 className="font-heading text-lg font-semibold">{t('emergency.qr.offTitle')}</h2>
            <p className="text-ink-2">{t('emergency.qr.offBody', { name: card.name })}</p>
            {card.canEdit ? (
              <OnlineButton block loading={busy === 'on'} onClick={() => void call('on')}>
                {t('emergency.qr.turnOn')}
              </OnlineButton>
            ) : (
              <p className="text-sm text-ink-2">{t('emergency.qr.askAdmin')}</p>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center gap-3 text-center">
              <p className="font-heading text-lg font-semibold">{card.name}</p>
              <Suspense fallback={<Skeleton className="aspect-square w-full max-w-[360px] rounded-card" />}>
                <QrCode
                  value={card.publicUrl}
                  size={Math.min(360, (typeof window === 'undefined' ? 360 : window.innerWidth) - 32)}
                  label={t('emergency.qr.label', { name: card.name })}
                />
              </Suspense>
              <p className="flex items-center gap-2 text-sm text-ink-2">
                <Sun size={18} aria-hidden className="shrink-0" />
                {t('emergency.qr.brightness')}
              </p>
            </div>
            <div className="grid gap-2">
              <Button
                variant="secondary"
                block
                loading={busy === 'wall'}
                icon={<Smartphone size={20} aria-hidden />}
                onClick={() => void save('wall')}
              >
                {t('emergency.qr.wallpaper')}
              </Button>
              <Button
                variant="secondary"
                block
                loading={busy === 'wallet'}
                icon={<CreditCard size={20} aria-hidden />}
                onClick={() => void save('wallet')}
              >
                {t('emergency.qr.wallet')}
              </Button>
            </div>
            {card.canEdit ? (
              <div className="grid gap-2 border-t border-line pt-4">
                <OnlineButton
                  variant="ghost"
                  block
                  icon={<RefreshCw size={20} aria-hidden />}
                  onClick={() => setConfirm('rotate')}
                >
                  {t('emergency.qr.rotate')}
                </OnlineButton>
                <p className="-mt-1 text-center text-sm text-ink-2">{t('emergency.qr.rotateHint')}</p>
                <OnlineButton variant="destructiveOutline" block onClick={() => setConfirm('off')}>
                  {t('emergency.qr.turnOff')}
                </OnlineButton>
              </div>
            ) : null}
          </>
        )}
      </div>
      <ConfirmSheet
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm === 'rotate' ? t('emergency.qr.rotateTitle') : t('emergency.qr.offConfirmTitle')}
        body={confirm === 'rotate' ? t('emergency.qr.rotateBody') : t('emergency.qr.offConfirmBody')}
        confirmLabel={confirm === 'rotate' ? t('emergency.qr.rotate') : t('emergency.qr.turnOff')}
        destructive={confirm === 'off'}
        onConfirm={() => void call(confirm ?? 'off')}
      />
    </>
  )
}
