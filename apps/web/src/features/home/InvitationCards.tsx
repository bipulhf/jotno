import type { InvitationDto } from '@jotno/shared/types/api'
import { useQueryClient } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { useT } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { useMyInvitations } from '~/lib/queries'

export function InvitationCards() {
  const t = useT()
  const qc = useQueryClient()
  const invites = useMyInvitations()
  const [accepting, setAccepting] = useState<InvitationDto | null>(null)
  if (!invites.data?.length) return null
  return (
    <>
      {invites.data.map((inv) => (
        <Card key={inv.id} tone="tinted" className="space-y-3 p-4">
          <p className="flex gap-3">
            <Users size={24} aria-hidden className="shrink-0 text-primary" />
            <span>
              {t('home.invite.body', {
                family: inv.familyName,
                name: inv.invitedByName ?? '',
                relation: t(`relation.${inv.relation}`),
              })}
            </span>
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  await api.post(`/invitations/${inv.id}/decline`)
                  await qc.invalidateQueries({ queryKey: ['invitations'] })
                } catch (e) {
                  toast.error(errorMessage(e, t))
                }
              }}
            >
              {t('home.invite.decline')}
            </Button>
            <Button onClick={() => setAccepting(inv)}>{t('home.invite.accept')}</Button>
          </div>
        </Card>
      ))}
      <ConfirmSheet
        open={accepting !== null}
        onOpenChange={(o) => !o && setAccepting(null)}
        title={t('home.invite.confirmTitle', { family: accepting?.familyName ?? '' })}
        body={t('home.invite.confirmBody')}
        confirmLabel={t('home.invite.accept')}
        onConfirm={async () => {
          if (!accepting) return
          try {
            await api.post(`/invitations/${accepting.id}/accept`)
            setAccepting(null)
            qc.clear()
            window.location.assign('/app/family')
          } catch (e) {
            toast.error(errorMessage(e, t))
          }
        }}
      />
    </>
  )
}
