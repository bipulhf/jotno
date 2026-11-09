import { toLocalDate } from '@jotno/shared/dates'
import { formatClockTime, formatDate } from '@jotno/shared/format'
import { parseDosePattern } from '@jotno/shared/rx/dose'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { Sheet } from '~/components/ui/Sheet'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { enablePush, type PushState, pushState } from '~/lib/push'
import { useFamily, useMe } from '~/lib/queries'
import { PushNotice } from './PushNotice'
import { RecipientsPicker } from './RecipientsPicker'

export type SetupMedicine = {
  id: string
  name: string
  dosePattern: string | null
  endDate: string | null
  isContinuing: boolean
  stoppedOn?: string | null | undefined
  timing?: string | null | undefined
}

/** A medicine can get a reminder when its dose pattern names times of day and the course isn't over. */
export function remindable(m: SetupMedicine, today = toLocalDate(new Date())): boolean {
  if (m.stoppedOn) return false
  if (!parseDosePattern(m.dosePattern ?? '')?.slots.length) return false
  return m.isContinuing || !m.endDate || m.endDate >= today
}

/**
 * Set reminders for a record's medicines and follow-up (01 §8): always optional, recipients chosen,
 * notification permission asked here — in context — and never on page load.
 */
export function ReminderSetupSheet({
  open,
  onOpenChange,
  recordId,
  memberId,
  medicines,
  followUp,
  onDone,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  recordId: string
  memberId: string
  medicines: SetupMedicine[]
  followUp: { dueDate: string } | null
  onDone?: (() => void) | undefined
}) {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const family = useFamily()
  const me = useMe()
  const eligible = medicines.filter((m) => remindable(m))
  const [picked, setPicked] = useState<string[]>([])
  const [withFollowUp, setWithFollowUp] = useState(true)
  const [recipients, setRecipients] = useState<string[]>([])
  const [push, setPush] = useState<PushState>('default')
  const [busy, setBusy] = useState(false)
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset each time the sheet opens
  useEffect(() => {
    if (!open) return
    setPicked(eligible.map((m) => m.id))
    setWithFollowUp(Boolean(followUp))
    const patient = family.data?.members.find((m) => m.id === memberId)
    setRecipients([patient?.hasLogin ? memberId : (me.data?.memberId ?? memberId)])
    setPush(pushState())
  }, [open])

  const slotsText = (p: string | null) =>
    (parseDosePattern(p ?? '')?.slots ?? []).map((s) => t(`records.slot.${s}`)).join(' · ')
  // What will actually happen, before the user agrees: clock times, with/before food, until when.
  const detailText = (m: SetupMedicine) => {
    const slots = family.data?.reminderSlots
    return [
      slots
        ? (parseDosePattern(m.dosePattern ?? '')?.slots ?? []).map((s) => formatClockTime(slots[s], locale)).join(', ')
        : null,
      m.timing && m.timing !== 'none' ? t(`records.timing.${m.timing}`) : null,
      m.isContinuing || !m.endDate
        ? t('health.med.ongoing')
        : t('health.med.until', { date: formatDate(m.endDate, locale, 'dayMonth') }),
    ]
      .filter(Boolean)
      .join(' · ')
  }

  const save = async () => {
    setBusy(true)
    try {
      if (push === 'default') setPush(await enablePush())
      await api.post(`/reminders/from-record/${recordId}`, {
        prescriptionItemIds: picked,
        followUp: withFollowUp && Boolean(followUp),
        recipientMemberIds: recipients,
      })
      await qc.invalidateQueries({ queryKey: ['reminders'] })
      toast.success(t('reminders.saved'))
      onOpenChange(false)
      onDone?.()
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }

  const nothing = !picked.length && !(withFollowUp && followUp)
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('reminders.setTitle')}
      description={t('reminders.setBody')}
      footer={
        <div className="grid grid-cols-[2fr_3fr] gap-2">
          <Button
            variant="secondary"
            block
            onClick={() => {
              onOpenChange(false)
              onDone?.()
            }}
          >
            {t('review.notNow')}
          </Button>
          <Button
            block
            loading={busy}
            loadingLabel={t('action.saving')}
            disabled={nothing || !recipients.length}
            onClick={() => void save()}
          >
            {t('reminders.set')}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <PushNotice state={push} />
        {eligible.length ? (
          <fieldset className="min-w-0 space-y-1">
            <legend className="mb-1 font-medium">{t('reminders.medicines')}</legend>
            {eligible.map((m) => (
              <Checkbox
                key={m.id}
                label={
                  <>
                    <span className="block">{`${m.name} — ${slotsText(m.dosePattern)}`}</span>
                    <span className="block text-sm text-ink-2">{detailText(m)}</span>
                  </>
                }
                checked={picked.includes(m.id)}
                onChange={(e) => setPicked((p) => (e.target.checked ? [...p, m.id] : p.filter((x) => x !== m.id)))}
              />
            ))}
          </fieldset>
        ) : null}
        {followUp ? (
          <Checkbox
            label={t('reminders.followUpOption', { date: formatDate(followUp.dueDate, locale) })}
            checked={withFollowUp}
            onChange={(e) => setWithFollowUp(e.target.checked)}
          />
        ) : null}
        {family.data ? (
          <RecipientsPicker members={family.data.members} value={recipients} onChange={setRecipients} />
        ) : null}
      </div>
    </Sheet>
  )
}
