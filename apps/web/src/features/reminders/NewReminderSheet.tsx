import { addDays, toLocalDate } from '@jotno/shared/dates'
import { formatClockTime } from '@jotno/shared/format'
import { parseDosePattern } from '@jotno/shared/rx/dose'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { ChoiceChip } from '~/components/ui/Chip'
import { DateField } from '~/components/ui/DateField'
import { MemberStrip } from '~/components/ui/MemberStrip'
import { Sheet } from '~/components/ui/Sheet'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { enablePush } from '~/lib/push'
import { useFamily } from '~/lib/queries'
import { useMedicines } from '../health/queries'
import { remindersKey } from './queries'
import { RecipientsPicker } from './RecipientsPicker'
import { remindable } from './ReminderSetupSheet'

const KINDS = ['medicine', 'follow_up', 'vaccine', 'custom'] as const
type Kind = (typeof KINDS)[number]
const REPEATS = ['none', 'day', 'week', 'month'] as const

/** Create sheet (02 §6.12): for whom → kind chips → a form for that kind → recipients → save. */
export function NewReminderSheet({
  open,
  onOpenChange,
  defaultMember,
  onSaved,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  defaultMember: string
  onSaved: () => void
}) {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const family = useFamily()
  const [member, setMember] = useState(defaultMember)
  const [kind, setKind] = useState<Kind>('custom')
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(addDays(toLocalDate(new Date()), 1))
  const [time, setTime] = useState('09:00')
  const [repeat, setRepeat] = useState<(typeof REPEATS)[number]>('none')
  const [picked, setPicked] = useState<string[]>([])
  const [recipients, setRecipients] = useState<string[]>([])
  const [error, setError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const meds = useMedicines(member)
  const eligible = (meds.data?.current ?? []).filter((m) => remindable(m))
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset each time the sheet opens
  useEffect(() => {
    if (!open) return
    setMember(defaultMember)
    setRecipients([defaultMember])
    setKind('custom')
    setTitle('')
    setPicked([])
    setError(undefined)
  }, [open])

  const pickMember = (id: string) => {
    setMember(id)
    setPicked([])
    const m = family.data?.members.find((x) => x.id === id)
    if (m?.hasLogin) setRecipients([id])
  }

  const save = async () => {
    if (kind === 'medicine' && !picked.length) return
    if (kind !== 'medicine' && !title.trim())
      return setError(t(kind === 'follow_up' ? 'reminders.doctorNeeded' : 'reminders.titleNeeded'))
    setBusy(true)
    try {
      await enablePush()
      if (kind === 'medicine') {
        const byRecord = new Map<string, string[]>()
        for (const m of eligible.filter((x) => picked.includes(x.id)))
          byRecord.set(m.recordId, [...(byRecord.get(m.recordId) ?? []), m.id])
        for (const [recordId, ids] of byRecord)
          await api.post(`/reminders/from-record/${recordId}`, {
            prescriptionItemIds: ids,
            followUp: false,
            recipientMemberIds: recipients,
          })
      } else {
        const schedule =
          kind === 'follow_up' || repeat === 'none'
            ? { type: 'once', at: [`${date}T${time}:00+06:00`] }
            : { type: 'repeat', every: repeat, time, start: date, end: null }
        await api.post('/reminders', {
          memberId: member,
          kind,
          title: title.trim(),
          schedule,
          recipientMemberIds: recipients,
        })
      }
      await qc.invalidateQueries({ queryKey: remindersKey })
      toast.success(t('reminders.savedOne'))
      onSaved()
      onOpenChange(false)
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }

  const name = family.data?.members.find((m) => m.id === member)?.name ?? ''
  const slots = family.data?.reminderSlots
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('reminders.new')}
      size="full"
      footer={
        kind === 'vaccine' ? null : (
          <Button
            block
            loading={busy}
            loadingLabel={t('action.saving')}
            disabled={!recipients.length || (kind === 'medicine' && !picked.length)}
            onClick={() => void save()}
          >
            {t('reminders.saveOne')}
          </Button>
        )
      }
    >
      <div className="space-y-5">
        {family.data ? (
          <div className="space-y-1">
            <p aria-hidden className="font-medium">
              {t('add.forWhom')}
            </p>
            <MemberStrip
              label={t('add.forWhom')}
              allowEveryone={false}
              members={family.data.members.map((m) => ({
                id: m.id,
                name: m.name,
                colorIndex: m.colorIndex,
                photoUrl: m.photoUrl,
              }))}
              value={member}
              onChange={(id) => id && pickMember(id)}
            />
          </div>
        ) : null}
        <fieldset className="min-w-0 space-y-2">
          <legend className="font-medium">{t('reminders.kindLabel')}</legend>
          <div className="grid grid-cols-2 gap-2">
            {KINDS.map((k) => (
              <ChoiceChip key={k} selected={kind === k} className="justify-center" onClick={() => setKind(k)}>
                {t(`reminders.newKind.${k}`)}
              </ChoiceChip>
            ))}
          </div>
        </fieldset>
        {kind === 'medicine' ? (
          eligible.length ? (
            <fieldset className="min-w-0 space-y-1">
              <legend className="mb-1 font-medium">{t('reminders.medicines')}</legend>
              {eligible.map((m) => (
                <Checkbox
                  key={m.id}
                  label={
                    <>
                      <span className="block">{m.name}</span>
                      <span className="block text-sm text-ink-2">
                        {(parseDosePattern(m.dosePattern ?? '')?.slots ?? [])
                          .map((s) => (slots ? formatClockTime(slots[s], locale) : t(`records.slot.${s}`)))
                          .join(', ')}
                      </span>
                    </>
                  }
                  checked={picked.includes(m.id)}
                  onChange={(e) => setPicked((p) => (e.target.checked ? [...p, m.id] : p.filter((x) => x !== m.id)))}
                />
              ))}
            </fieldset>
          ) : meds.isPending ? null : (
            <p className="rounded-card bg-sunken p-4 text-ink-2">{t('reminders.medNone', { name })}</p>
          )
        ) : kind === 'vaccine' ? (
          <div className="space-y-3 rounded-card bg-sunken p-4">
            <p className="text-ink-2">{t('reminders.vaccineHint')}</p>
            <Link
              to="/app/family/$memberId"
              params={{ memberId: member }}
              search={{ tab: 'vaccines' }}
              className="press flex min-h-12 items-center gap-2 font-semibold text-primary"
            >
              <span className="flex-1">{t('reminders.openVaccines')}</span>
              <ChevronRight size={20} aria-hidden />
            </Link>
          </div>
        ) : (
          <>
            <TextField
              label={t(kind === 'follow_up' ? 'reminders.doctorLabel' : 'reminders.titleLabel')}
              value={title}
              error={error}
              onChange={(e) => setTitle(e.target.value)}
            />
            <DateField
              label={t('reminders.date')}
              value={date}
              onChange={(d) => d && setDate(d)}
              min={toLocalDate(new Date())}
            />
            <TextField
              label={t('reminders.time')}
              type="time"
              value={time}
              hint={/^\d{2}:\d{2}$/.test(time) ? formatClockTime(time, locale) : undefined}
              onChange={(e) => setTime(e.target.value)}
            />
            {kind === 'custom' ? (
              <fieldset className="min-w-0 space-y-2">
                <legend className="font-medium">{t('reminders.repeat')}</legend>
                <div className="grid grid-cols-2 gap-2">
                  {REPEATS.map((r) => (
                    <ChoiceChip key={r} selected={repeat === r} className="justify-center" onClick={() => setRepeat(r)}>
                      {t(`reminders.repeats.${r}`)}
                    </ChoiceChip>
                  ))}
                </div>
              </fieldset>
            ) : null}
          </>
        )}
        {family.data && kind !== 'vaccine' ? (
          <RecipientsPicker members={family.data.members} value={recipients} onChange={setRecipients} />
        ) : null}
      </div>
    </Sheet>
  )
}
