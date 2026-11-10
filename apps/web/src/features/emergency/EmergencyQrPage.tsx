import type { EmergencyCardDto } from '@jotno/shared/types/sharing'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { CreditCard, Download, HeartPulse, QrCode as QrCodeIcon, RefreshCw, Smartphone, Sun } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { toast } from 'sonner'
import { EmergencySkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { ErrorState } from '~/components/ui/ErrorState'
import { OnlineButton } from '~/components/ui/OnlineButton'
import { Skeleton } from '~/components/ui/Skeleton'
import { Spinner } from '~/components/ui/Spinner'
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
  const qrSize =
    typeof window === 'undefined' ? 300 : window.innerWidth >= 768 ? 300 : Math.min(320, window.innerWidth - 72)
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
      <div className="mx-auto w-full max-w-[480px] px-4 py-4 md:max-w-4xl md:px-6 md:py-8">
        {q.isPending ? (
          <EmergencySkeleton />
        ) : q.isError || !card ? (
          <ErrorState
            message={q.error instanceof OfflineMissing ? t('state.notOffline') : errorMessage(q.error, t)}
            onRetry={() => void q.refetch()}
          />
        ) : !card.publicEnabled || !card.publicUrl ? (
          <section className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-panel border border-line bg-surface p-6 text-center md:mt-8 md:p-8">
            <span className="inline-flex size-16 items-center justify-center rounded-full bg-high-bg text-high">
              <QrCodeIcon size={30} aria-hidden />
            </span>
            <div className="space-y-2">
              <h2 className="font-heading text-lg font-semibold">{t('emergency.qr.offTitle')}</h2>
              <p className="text-ink-2">{t('emergency.qr.offBody', { name: card.name })}</p>
            </div>
            {card.canEdit ? (
              <OnlineButton block loading={busy === 'on'} onClick={() => void call('on')}>
                {t('emergency.qr.turnOn')}
              </OnlineButton>
            ) : (
              <p className="text-sm text-ink-2">{t('emergency.qr.askAdmin')}</p>
            )}
          </section>
        ) : (
          <div className="space-y-6 md:grid md:grid-cols-2 md:items-start md:gap-8 md:space-y-0">
            {/* the card someone scans: name and blood group above the code */}
            <section
              aria-labelledby="qr-name"
              className="overflow-hidden rounded-panel border border-line bg-surface shadow-soft md:sticky md:top-20"
            >
              <div className="flex items-center justify-between gap-3 border-b border-high/20 bg-high-bg px-5 py-4">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-high">
                    <HeartPulse size={16} aria-hidden className="shrink-0" />
                    {t('emergency.qr.card')}
                  </p>
                  <h2 id="qr-name" className="font-heading text-xl font-semibold break-words text-ink">
                    {card.name}
                  </h2>
                </div>
                {card.bloodGroup !== 'unknown' ? (
                  <span className="shrink-0 rounded-card border-2 border-high bg-surface px-3 py-1 font-heading text-xl font-bold text-high tabular">
                    {card.bloodGroup}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-col items-center gap-4 px-5 py-6">
                <Suspense fallback={<Skeleton className="rounded-card" style={{ width: qrSize, height: qrSize }} />}>
                  <QrCode value={card.publicUrl} size={qrSize} label={t('emergency.qr.label', { name: card.name })} />
                </Suspense>
                <p className="flex items-center gap-2 text-center text-sm text-ink-2">
                  <Sun size={18} aria-hidden className="shrink-0" />
                  {t('emergency.qr.brightness')}
                </p>
              </div>
            </section>

            <div className="space-y-6">
              <section aria-labelledby="qr-save" className="space-y-3">
                <h2 id="qr-save" className="font-heading text-md font-semibold">
                  {t('emergency.qr.saveTitle')}
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1">
                  {(
                    [
                      ['wall', Smartphone, 'wallpaper', 'wallpaperHint', 'bg-lilac'],
                      ['wallet', CreditCard, 'wallet', 'walletHint', 'bg-lime'],
                    ] as const
                  ).map(([kind, Icon, label, hint, tone]) => (
                    <button
                      key={kind}
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void save(kind)}
                      className="press hover-lift flex min-h-20 items-start gap-3 rounded-card border border-line bg-surface p-4 text-left disabled:opacity-60"
                    >
                      <span
                        className={`inline-flex size-11 shrink-0 items-center justify-center rounded-input text-on-accent ${tone}`}
                      >
                        {busy === kind ? <Spinner /> : <Icon size={22} aria-hidden />}
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 font-semibold text-ink">
                          {t(`emergency.qr.${label}`)}
                          <Download size={16} aria-hidden className="shrink-0 text-ink-2" />
                        </span>
                        <span className="mt-0.5 block text-sm text-ink-2">{t(`emergency.qr.${hint}`)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {card.canEdit ? (
                <section aria-labelledby="qr-manage" className="space-y-3">
                  <h2 id="qr-manage" className="font-heading text-md font-semibold">
                    {t('emergency.qr.manageTitle')}
                  </h2>
                  <div className="divide-y divide-line rounded-card border border-line bg-surface">
                    <div className="space-y-2 p-4">
                      <OnlineButton
                        variant="secondary"
                        block
                        icon={<RefreshCw size={20} aria-hidden />}
                        onClick={() => setConfirm('rotate')}
                      >
                        {t('emergency.qr.rotate')}
                      </OnlineButton>
                      <p className="text-sm text-ink-2">{t('emergency.qr.rotateHint')}</p>
                    </div>
                    <div className="space-y-2 p-4">
                      <OnlineButton variant="destructiveOutline" block onClick={() => setConfirm('off')}>
                        {t('emergency.qr.turnOff')}
                      </OnlineButton>
                      <p className="text-sm text-ink-2">{t('emergency.qr.offHint')}</p>
                    </div>
                  </div>
                </section>
              ) : null}
            </div>
          </div>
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
