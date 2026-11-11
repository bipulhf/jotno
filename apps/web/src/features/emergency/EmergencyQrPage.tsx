import type { EmergencyCardDto } from '@jotno/shared/types/sharing'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { HeartPulse, PowerOff, QrCode as QrCodeIcon, RefreshCw, Sun } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { EmergencySkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { ErrorState } from '~/components/ui/ErrorState'
import { OnlineButton } from '~/components/ui/OnlineButton'
import { Skeleton } from '~/components/ui/Skeleton'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { OfflineMissing } from '~/lib/offline-store'
import { EmergencyDownloads } from './EmergencyDownloads'
import { ek, useEmergencyCard } from './queries'

const QrCode = lazy(async () => ({ default: (await import('~/components/ui/QrCode')).QrCode }))

/** Width of the element, kept current: the QR fills its card at every screen size. */
function useWidth<T extends HTMLElement>(fallback: number) {
  const [el, setEl] = useState<T | null>(null)
  const [w, setW] = useState(fallback)
  useEffect(() => {
    if (!el) return
    const ro = new ResizeObserver(([e]) => e && setW(Math.floor(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return [setEl, w] as const
}

/** Emergency QR (02 §6.14): QR at max size, brightness hint, downloads, turn off, change QR. */
export function EmergencyQrPage({ memberId }: { memberId: string }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const qc = useQueryClient()
  const q = useEmergencyCard(memberId)
  const [busy, setBusy] = useState<null | 'on' | 'off' | 'rotate'>(null)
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

  const card = q.data
  const [qrBox, qrWidth] = useWidth<HTMLDivElement>(280)
  const qrSize = Math.min(qrWidth, 360)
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
      <div className="mx-auto w-full max-w-[480px] px-4 py-4 md:max-w-4xl md:px-6 md:py-8 lg:max-w-5xl">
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
          <div className="space-y-6 md:grid md:grid-cols-2 md:items-start md:gap-8 md:space-y-0 lg:grid-cols-[400px_minmax(0,1fr)] lg:gap-10">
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
              <div className="space-y-4 p-4 sm:p-5">
                <div ref={qrBox} className="flex w-full justify-center">
                  <Suspense fallback={<Skeleton className="rounded-card" style={{ width: qrSize, height: qrSize }} />}>
                    <QrCode value={card.publicUrl} size={qrSize} label={t('emergency.qr.label', { name: card.name })} />
                  </Suspense>
                </div>
                <p className="flex items-start gap-2.5 rounded-input bg-sunken px-3 py-2.5 text-sm text-ink-2">
                  <Sun size={18} aria-hidden className="mt-0.5 shrink-0" />
                  {t('emergency.qr.brightness')}
                </p>
              </div>
            </section>

            <div className="space-y-6">
              <section aria-labelledby="qr-save" className="space-y-3">
                <h2 id="qr-save" className="font-heading text-md font-semibold">
                  {t('emergency.qr.saveTitle')}
                </h2>
                <EmergencyDownloads card={card} publicUrl={card.publicUrl} />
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
                      <OnlineButton
                        variant="destructiveOutline"
                        block
                        icon={<PowerOff size={20} aria-hidden />}
                        onClick={() => setConfirm('off')}
                      >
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
