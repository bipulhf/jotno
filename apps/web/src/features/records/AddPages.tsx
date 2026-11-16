import { toLocalDate } from '@jotno/shared/dates'
import { PHARMACY_REASONS } from '@jotno/shared/schemas/records'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { FormSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { ChoiceChip } from '~/components/ui/Chip'
import { DateField } from '~/components/ui/DateField'
import { DrugAutocomplete } from '~/components/ui/DrugAutocomplete'
import { IconButton } from '~/components/ui/IconButton'
import { MemberStrip } from '~/components/ui/MemberStrip'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { TextField } from '~/components/ui/TextField'
import { useT } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { haptic } from '~/lib/haptics'
import { postOrQueue } from '~/lib/outbox-sync'
import { useFamily } from '~/lib/queries'
import { initialFromRecord, RecordForm, type RecordFormType } from './RecordForm'

function useBack() {
  const router = useRouter()
  const navigate = useNavigate()
  return () => (router.history.length > 1 ? router.history.back() : void navigate({ to: '/app' }))
}

async function afterSave(
  qc: ReturnType<typeof useQueryClient>,
  navigate: ReturnType<typeof useNavigate>,
  id: string | null,
  msg: string,
) {
  haptic(10)
  toast.success(msg)
  // queued offline (id null): back Home, where "Waiting for internet" shows it
  if (!id) return void (await navigate({ to: '/app', replace: true }))
  await qc.invalidateQueries({ queryKey: ['records'] })
  await navigate({ to: '/app/records/$recordId', params: { recordId: id }, replace: true })
}

/** Minimal pharmacy entry (01 §5.5): member, medicine name(s), date, reason. */
export function PharmacyPage({ member }: { member: string }) {
  const t = useT()
  const back = useBack()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const family = useFamily()
  const [memberId, setMemberId] = useState(member)
  const [meds, setMeds] = useState<{ name: string; drugId: string | null }[]>([{ name: '', drugId: null }])
  const [date, setDate] = useState(toLocalDate(new Date()))
  const [reasons, setReasons] = useState<string[]>([])
  const [reasonText, setReasonText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | undefined>()
  const save = async () => {
    const medicines = meds.filter((m) => m.name.trim())
    if (!medicines.length) {
      setError(t('records.pharmacy.needMedicine'))
      return
    }
    setBusy(true)
    try {
      const r = await postOrQueue('/records/pharmacy', {
        memberId,
        recordDate: date,
        medicines,
        reasons,
        reasonText: reasonText || null,
      })
      await afterSave(qc, navigate, r?.id ?? null, t(r ? 'records.saved' : 'offline.queued'))
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <AppBar title={t('add.pharmacy.title')} onBack={back} />
      <div className="mx-auto grid w-full max-w-5xl items-start gap-6 px-4 py-5 md:px-6 lg:grid-cols-2 lg:gap-x-8 lg:px-8">
        {family.data ? (
          <div className="min-w-0 lg:col-span-2">
            <p className="mb-1 font-medium">{t('add.forWhom')}</p>
            <MemberStrip
              label={t('add.forWhom')}
              allowEveryone={false}
              members={family.data.members.map((m) => ({
                id: m.id,
                name: m.name,
                colorIndex: m.colorIndex,
                photoUrl: m.photoUrl,
              }))}
              value={memberId}
              onChange={(id) => id && setMemberId(id)}
            />
          </div>
        ) : null}
        <section className="space-y-3">
          {meds.map((m, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: positional rows
            <div key={i} className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <DrugAutocomplete
                  label={
                    meds.length > 1 ? t('records.pharmacy.medicineN', { n: i + 1 }) : t('records.pharmacy.medicine')
                  }
                  value={m.name}
                  error={i === 0 ? error : undefined}
                  onChange={(v) => setMeds(meds.map((x, j) => (j === i ? { name: v, drugId: null } : x)))}
                  onPick={(d) =>
                    setMeds(
                      meds.map((x, j) =>
                        j === i ? { name: `${d.brandName}${d.strength ? ` ${d.strength}` : ''}`, drugId: d.id } : x,
                      ),
                    )
                  }
                />
              </div>
              {meds.length > 1 ? (
                <IconButton
                  label={t('records.med.remove', { n: i + 1 })}
                  icon={<X size={20} aria-hidden />}
                  onClick={() => setMeds(meds.filter((_, j) => j !== i))}
                />
              ) : null}
            </div>
          ))}
          <Button
            variant="ghost"
            size="sm"
            icon={<Plus size={18} aria-hidden />}
            onClick={() => setMeds([...meds, { name: '', drugId: null }])}
          >
            {t('records.pharmacy.addAnother')}
          </Button>
        </section>
        <DateField
          label={t('records.date')}
          value={date}
          onChange={(v) => v && setDate(v)}
          quickChips
          max={toLocalDate(new Date())}
        />
        <fieldset className="lg:col-span-2">
          <legend className="mb-2 font-medium">{t('records.pharmacy.reason')}</legend>
          <div className="flex flex-wrap gap-2">
            {PHARMACY_REASONS.map((r) => (
              <ChoiceChip
                key={r}
                selected={reasons.includes(r)}
                onClick={() => setReasons(reasons.includes(r) ? reasons.filter((x) => x !== r) : [...reasons, r])}
              >
                {t(`records.reason.${r}`)}
              </ChoiceChip>
            ))}
          </div>
          {reasons.includes('other') ? (
            <TextField
              className="mt-3"
              label={t('records.pharmacy.otherReason')}
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
            />
          ) : null}
        </fieldset>
        <StickyActionsSpacer />
        <StickyActions className="md:max-w-sm lg:col-span-2">
          <Button block loading={busy} loadingLabel={t('action.saving')} onClick={save}>
            {t('records.pharmacy.save')}
          </Button>
        </StickyActions>
      </div>
    </>
  )
}

export function ManualPage({ type, member }: { type: RecordFormType; member: string }) {
  const t = useT()
  const back = useBack()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const family = useFamily()
  return (
    <>
      <AppBar title={t('records.manualTitle', { type: t(`recordType.${type}`) })} onBack={back} />
      {family.data ? (
        <RecordForm
          family={family.data}
          initial={initialFromRecord(null, member, type)}
          submitLabel={t('records.saveRecord')}
          onSubmit={async (v) => {
            try {
              const r = await postOrQueue('/records/manual', {
                memberId: v.memberId,
                type: v.type,
                title: v.title || null,
                recordDate: v.recordDate,
                notes: v.notes || null,
                details: v.details,
              })
              await afterSave(qc, navigate, r?.id ?? null, t(r ? 'records.saved' : 'offline.queued'))
            } catch (e) {
              throw new Error(errorMessage(e, t))
            }
          }}
        />
      ) : (
        <div className="p-4">
          <FormSkeleton fields={3} />
        </div>
      )}
    </>
  )
}

export function VaccinePage({ member }: { member: string }) {
  const t = useT()
  const back = useBack()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const family = useFamily()
  const [memberId, setMemberId] = useState(member)
  const [name, setName] = useState('')
  const [dose, setDose] = useState('1')
  const [date, setDate] = useState(toLocalDate(new Date()))
  const [place, setPlace] = useState('')
  const [next, setNext] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | undefined>()
  const save = async () => {
    if (!name.trim()) {
      setError(t('errors.NAME_REQUIRED'))
      return
    }
    setBusy(true)
    try {
      const r = await postOrQueue('/records/vaccination', {
        memberId,
        vaccineName: name.trim(),
        doseNumber: Number.parseInt(dose, 10) || 1,
        givenOn: date,
        place: place || null,
        nextDueOn: next,
      })
      await afterSave(qc, navigate, r?.id ?? null, t(r ? 'records.saved' : 'offline.queued'))
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <AppBar title={t('add.vaccine.title')} onBack={back} />
      <div className="mx-auto grid w-full max-w-5xl items-start gap-6 px-4 py-5 md:px-6 lg:grid-cols-2 lg:gap-x-8 lg:px-8">
        {family.data ? (
          <div className="min-w-0 lg:col-span-2">
            <p className="mb-1 font-medium">{t('add.forWhom')}</p>
            <MemberStrip
              label={t('add.forWhom')}
              allowEveryone={false}
              members={family.data.members.map((m) => ({
                id: m.id,
                name: m.name,
                colorIndex: m.colorIndex,
                photoUrl: m.photoUrl,
              }))}
              value={memberId}
              onChange={(id) => id && setMemberId(id)}
            />
          </div>
        ) : null}
        <TextField
          label={t('records.vaccine.name')}
          value={name}
          error={error}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          label={t('records.vaccine.dose')}
          inputMode="numeric"
          value={dose}
          onChange={(e) => setDose(e.target.value)}
        />
        <DateField
          label={t('records.vaccine.given')}
          value={date}
          onChange={(v) => v && setDate(v)}
          quickChips
          max={toLocalDate(new Date())}
        />
        <TextField
          label={t('records.vaccine.place')}
          optionalLabel={t('common.optional')}
          value={place}
          onChange={(e) => setPlace(e.target.value)}
        />
        <DateField
          label={t('records.vaccine.next')}
          optionalLabel={t('common.optional')}
          value={next}
          onChange={setNext}
        />
        <StickyActionsSpacer />
        <StickyActions className="md:max-w-sm lg:col-span-2">
          <Button block loading={busy} loadingLabel={t('action.saving')} onClick={save}>
            {t('records.saveRecord')}
          </Button>
        </StickyActions>
      </div>
    </>
  )
}
