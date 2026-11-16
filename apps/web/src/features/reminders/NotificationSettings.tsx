import type { FamilyDto } from '@jotno/shared/types/api'
import type { NotificationPrefs } from '@jotno/shared/types/reminders'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Bell, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { enablePush, type PushState, pushState } from '~/lib/push'
import { qk } from '~/lib/queries'
import { PushNotice } from './PushNotice'

const KINDS = ['medicine', 'follow_up', 'vaccine', 'custom', 'ready_to_check', 'plan'] as const
const SLOTS = ['morning', 'noon', 'evening', 'night'] as const

/** Settings → Notifications (02 §6.15): permission, test notification, per-kind toggles, family reminder times. */
export function NotificationSettings({
  isAdmin,
  family,
  showTitle = true,
}: {
  isAdmin: boolean
  family: FamilyDto | undefined
  /** Off where the page already names the section (Settings › Notifications). */
  showTitle?: boolean
}) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const [push, setPush] = useState<PushState>('default')
  useEffect(() => setPush(pushState()), [])
  const prefs = useQuery({
    queryKey: ['me', 'notifications'],
    queryFn: () => api.get<NotificationPrefs>('/me/notifications'),
  })
  const [slots, setSlots] = useState(family?.reminderSlots)
  useEffect(() => setSlots(family?.reminderSlots), [family?.reminderSlots])

  const toggle = async (k: (typeof KINDS)[number], on: boolean) => {
    if (!prefs.data) return
    const next = { ...prefs.data, [k]: on }
    qc.setQueryData(['me', 'notifications'], next)
    try {
      await api.put('/me/notifications', next)
    } catch (e) {
      toast.error(errorMessage(e, t))
      await prefs.refetch()
    }
  }
  const saveSlots = async () => {
    if (!slots) return
    try {
      await api.put('/family/reminder-slots', slots)
      await qc.invalidateQueries({ queryKey: qk.family })
      await qc.invalidateQueries({ queryKey: ['reminders'] })
      toast.success(t('reminders.slotsSaved'))
    } catch (e) {
      toast.error(errorMessage(e, t))
    }
  }

  return (
    <section
      className="space-y-3"
      {...(showTitle ? { 'aria-labelledby': 'notif-h' } : { 'aria-label': t('reminders.settings.title') })}
    >
      {showTitle ? (
        <h2 id="notif-h" className="px-1 font-heading text-md font-semibold text-ink">
          {t('reminders.settings.title')}
        </h2>
      ) : null}
      <div className="space-y-4 rounded-card border border-line bg-surface p-4">
        {push === 'granted' || push === 'default' ? (
          <p className="flex items-center gap-2">
            <Bell size={20} aria-hidden className="text-primary" />
            {t(`reminders.settings.state.${push}`)}
          </p>
        ) : (
          <PushNotice state={push} />
        )}
        <div className="flex flex-wrap gap-2">
          {push === 'default' ? (
            <Button onClick={async () => setPush(await enablePush())}>{t('reminders.push.enable')}</Button>
          ) : null}
          <Button
            variant="secondary"
            disabled={push !== 'granted'}
            onClick={async () => {
              try {
                await api.post('/push/test')
                toast.success(t('reminders.settings.testSent'))
              } catch (e) {
                toast.error(errorMessage(e, t))
              }
            }}
          >
            {t('reminders.settings.test')}
          </Button>
        </div>
        {push !== 'granted' ? <p className="text-sm text-ink-2">{t('reminders.settings.testOff')}</p> : null}
        {prefs.data ? (
          <fieldset className="min-w-0">
            <legend className="mb-1 font-medium">{t('reminders.settings.kinds')}</legend>
            {KINDS.map((k) => (
              <Checkbox
                key={k}
                label={t(`reminders.settings.kind.${k}`)}
                checked={prefs.data[k]}
                onChange={(e) => void toggle(k, e.target.checked)}
              />
            ))}
          </fieldset>
        ) : null}
        <Link to="/app/reminders" className="press flex min-h-12 items-center gap-2 font-semibold text-primary">
          <span className="flex-1">{t('reminders.title')}</span>
          <ChevronRight size={20} aria-hidden />
        </Link>
      </div>
      {isAdmin && slots ? (
        <div className="space-y-3 rounded-card border border-line bg-surface p-4">
          <p className="font-medium">{t('reminders.slots')}</p>
          <p className="text-sm text-ink-2">{t('reminders.slotsHint')}</p>
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
            {SLOTS.map((s) => (
              <TextField
                key={s}
                type="time"
                label={t(`records.slot.${s}`)}
                value={slots[s]}
                onChange={(e) => setSlots({ ...slots, [s]: e.target.value })}
              />
            ))}
          </div>
          <Button variant="secondary" onClick={() => void saveSlots()}>
            {t('reminders.slotsSave')}
          </Button>
        </div>
      ) : null}
    </section>
  )
}
