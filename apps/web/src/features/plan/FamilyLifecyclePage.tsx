import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { Crown, DoorOpen, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { OnlineButton } from '~/components/ui/OnlineButton'
import { PageContainer } from '~/components/ui/PageContainer'
import { Sheet } from '~/components/ui/Sheet'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { logout } from '~/lib/logout'
import { useFamily, useMe } from '~/lib/queries'

/**
 * Settings → Family (01 §3.8): transfer ownership (owner), leave the family (everyone else), delete the
 * family (owner). Each says exactly what will happen before anything happens.
 */
export function FamilyLifecyclePage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const qc = useQueryClient()
  const me = useMe()
  const family = useFamily()
  const [sheet, setSheet] = useState<null | 'transfer' | 'leave' | 'delete'>(null)
  const [to, setTo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const isOwner = me.data?.role === 'owner'
  const admins = (family.data?.members ?? []).filter((m) => m.role === 'admin' && m.hasLogin)

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <AppBar
        title={t('lifecycle.title')}
        onBack={() => (router.history.length > 1 ? router.history.back() : void navigate({ to: '/app/settings' }))}
      />
      <PageContainer className="grid items-start gap-4 md:grid-cols-2">
        {isOwner ? (
          <>
            <section className="space-y-3 rounded-card border border-line bg-surface p-4">
              <h2 className="flex items-center gap-2 font-heading text-md font-semibold">
                <Crown size={20} aria-hidden className="text-primary" />
                {t('lifecycle.transferTitle')}
              </h2>
              <p className="text-ink-2">{t('lifecycle.transferBody')}</p>
              {admins.length ? (
                <OnlineButton variant="secondary" block onClick={() => setSheet('transfer')}>
                  {t('lifecycle.transfer')}
                </OnlineButton>
              ) : (
                <p className="text-sm text-ink-2">{t('lifecycle.transferNoAdmin')}</p>
              )}
            </section>
            <section className="space-y-3 rounded-card border border-high/40 bg-surface p-4">
              <h2 className="flex items-center gap-2 font-heading text-md font-semibold text-high">
                <Trash2 size={20} aria-hidden />
                {t('lifecycle.deleteTitle')}
              </h2>
              <p className="text-ink-2">{t('lifecycle.deleteBody')}</p>
              <OnlineButton variant="destructiveOutline" block onClick={() => setSheet('delete')}>
                {t('lifecycle.delete')}
              </OnlineButton>
            </section>
          </>
        ) : (
          <section className="space-y-3 rounded-card border border-line bg-surface p-4">
            <h2 className="flex items-center gap-2 font-heading text-md font-semibold">
              <DoorOpen size={20} aria-hidden className="text-primary" />
              {t('lifecycle.leaveTitle')}
            </h2>
            <p className="text-ink-2">{t('lifecycle.leaveBody')}</p>
            <OnlineButton variant="destructiveOutline" block onClick={() => setSheet('leave')}>
              {t('lifecycle.leave')}
            </OnlineButton>
          </section>
        )}
      </PageContainer>

      <Sheet
        open={sheet === 'transfer'}
        onOpenChange={(o) => !o && setSheet(null)}
        title={t('lifecycle.transferTitle')}
        description={t('lifecycle.transferPick')}
        footer={
          <Button
            block
            disabled={!to}
            loading={busy}
            onClick={() =>
              void run(async () => {
                await api.post('/family/transfer', { memberId: to })
                await qc.invalidateQueries()
                toast.success(t('lifecycle.transferred'))
                setSheet(null)
              })
            }
          >
            {t('lifecycle.transfer')}
          </Button>
        }
      >
        <div role="radiogroup" aria-label={t('lifecycle.transferPick')} className="space-y-2">
          {admins.map((m) => (
            // biome-ignore lint/a11y/useSemanticElements: a whole row is the choice (same pattern as MemberStrip)
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={to === m.id}
              onClick={() => setTo(m.id)}
              className={cn(
                'press flex min-h-14 w-full items-center gap-3 rounded-card border px-3 text-left',
                to === m.id ? 'border-primary bg-tint' : 'border-line',
              )}
            >
              <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl} size={40} />
              <span className="flex-1 font-medium">{m.name}</span>
            </button>
          ))}
        </div>
      </Sheet>

      <ConfirmSheet
        open={sheet === 'leave'}
        onOpenChange={(o) => !o && setSheet(null)}
        title={t('lifecycle.leaveConfirmTitle')}
        body={t('lifecycle.leaveConfirmBody')}
        confirmLabel={t('lifecycle.leave')}
        destructive
        onConfirm={() =>
          run(async () => {
            await api.post('/family/leave')
            qc.clear()
            window.location.assign('/app')
          })
        }
      />
      <ConfirmSheet
        open={sheet === 'delete'}
        onOpenChange={(o) => !o && setSheet(null)}
        title={t('lifecycle.deleteConfirmTitle')}
        body={t('lifecycle.deleteConfirmBody')}
        confirmLabel={t('lifecycle.delete')}
        destructive
        typedWord={family.data?.name ?? ''}
        onConfirm={() =>
          run(async () => {
            await api.post('/family/delete', { confirm: family.data?.name ?? '' })
            await logout()
          })
        }
      />
    </>
  )
}
