import { toLatinDigits } from '@jotno/shared/digits'
import type { BloodGroup, Relation } from '@jotno/shared/schemas/family'
import type { Allergy, Condition, MemberDto } from '@jotno/shared/types/api'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Camera } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { FormSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { DateField } from '~/components/ui/DateField'
import { ErrorState } from '~/components/ui/ErrorState'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { TextField } from '~/components/ui/TextField'
import { useT } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { squareAvatar } from '~/lib/avatar'
import { cn } from '~/lib/cn'
import { memberColorStyle } from '~/lib/member-color'
import { qk, useMe, useMember } from '~/lib/queries'
import { AllergyEditor } from './AllergyEditor'
import { ConditionEditor } from './ConditionEditor'
import { BloodGroupPicker, RelationPicker, SexPicker } from './fields'

const num = (s: string): number | null => {
  const n = Number.parseFloat(toLatinDigits(s))
  return Number.isFinite(n) ? n : null
}

function Form({ m }: { m: MemberDto }) {
  const t = useT()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const me = useMe()
  const fileRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(m.name)
  const [relation, setRelation] = useState<Relation>(m.relation)
  const [dob, setDob] = useState<string | null>(m.dob)
  const [exactDob, setExactDob] = useState(m.dob !== null || m.approxBirthYear === null)
  const [age, setAge] = useState(m.approxBirthYear ? String(new Date().getFullYear() - m.approxBirthYear) : '')
  const [sex, setSex] = useState(m.sex)
  const [blood, setBlood] = useState<BloodGroup>(m.bloodGroup)
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ftin'>('cm')
  const [heightCm, setHeightCm] = useState(m.heightCm === null ? '' : String(m.heightCm))
  const [ft, setFt] = useState(m.heightCm ? String(Math.floor(m.heightCm / 30.48)) : '')
  const [inch, setInch] = useState(m.heightCm ? String(Math.round((m.heightCm / 2.54) % 12)) : '')
  const [weight, setWeight] = useState(m.weightKg === null ? '' : String(m.weightKg))
  const [allergies, setAllergies] = useState<Allergy[]>(m.allergies)
  const [conditions, setConditions] = useState<Condition[]>(m.conditions)
  const [colorIndex, setColorIndex] = useState(m.colorIndex)
  const [busy, setBusy] = useState(false)
  const [nameError, setNameError] = useState<string | undefined>()
  const [photo, setPhoto] = useState(m.photoUrl)
  const isSelfOwner = m.role === 'owner' && me.data?.memberId === m.id

  const save = async () => {
    if (!name.trim()) {
      setNameError(t('errors.VALIDATION_FAILED'))
      return
    }
    setBusy(true)
    try {
      const h =
        heightUnit === 'cm'
          ? num(heightCm)
          : num(ft) !== null
            ? Math.round(((num(ft) ?? 0) * 12 + (num(inch) ?? 0)) * 2.54)
            : null
      const body: Record<string, unknown> = {
        name: name.trim(),
        sex,
        bloodGroup: blood,
        heightCm: h,
        weightKg: num(weight),
        allergies: allergies.filter((a) => a.name.trim()),
        conditions,
        colorIndex,
      }
      if (!isSelfOwner) body.relation = relation
      if (exactDob && dob !== m.dob) body.dob = dob
      if (!exactDob) body.approxAge = num(age)
      await api.patch(`/members/${m.id}`, body)
      await qc.invalidateQueries({ queryKey: qk.member(m.id) })
      await qc.invalidateQueries({ queryKey: qk.family })
      toast.success(t('family.saved'))
      await navigate({ to: '/app/family/$memberId', params: { memberId: m.id } })
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl items-start gap-6 px-4 py-5 md:px-6 lg:grid-cols-2 lg:gap-x-8 lg:px-8">
      <div className="flex items-center gap-4 lg:col-span-2">
        <MemberAvatar name={name || m.name} colorIndex={colorIndex} photoUrl={photo} size={88} />
        <div className="flex flex-col gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<Camera size={18} aria-hidden />}
            onClick={() => fileRef.current?.click()}
          >
            {photo ? t('family.changePhoto') : t('family.addPhoto')}
          </Button>
          {photo ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await api.delete(`/members/${m.id}/photo`)
                setPhoto(null)
              }}
            >
              {t('family.removePhoto')}
            </Button>
          ) : null}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              try {
                const blob = await squareAvatar(f)
                const r = await api.put<MemberDto>(`/members/${m.id}/photo`, blob, {
                  headers: { 'content-type': 'image/webp' },
                })
                setPhoto(r.photoUrl)
                await qc.invalidateQueries({ queryKey: qk.family })
              } catch (err) {
                toast.error(errorMessage(err, t))
              }
            }}
          />
        </div>
      </div>
      <TextField label={t('family.name')} value={name} error={nameError} onChange={(e) => setName(e.target.value)} />
      {isSelfOwner ? null : <RelationPicker value={relation} onChange={setRelation} />}
      <div className="space-y-2">
        {exactDob ? (
          <DateField
            label={t('family.dob')}
            optionalLabel={t('common.optional')}
            value={dob}
            onChange={setDob}
            max={new Date().toISOString().slice(0, 10)}
          />
        ) : (
          <TextField
            label={t('family.approxAge')}
            optionalLabel={t('common.optional')}
            inputMode="numeric"
            value={age}
            onChange={(e) => setAge(e.target.value)}
          />
        )}
        <button
          type="button"
          className="inline-flex min-h-11 items-center font-semibold text-primary underline"
          onClick={() => setExactDob((x) => !x)}
        >
          {exactDob ? t('family.dontKnowDob') : t('family.knowDob')}
        </button>
      </div>
      <SexPicker value={sex} onChange={setSex} />
      <BloodGroupPicker value={blood} onChange={setBlood} />
      <fieldset className="space-y-3">
        <legend className="mb-2 text-md font-semibold">{t('family.body')}</legend>
        <SegmentedControl
          label={t('family.heightUnit')}
          size="sm"
          value={heightUnit}
          onChange={setHeightUnit}
          segments={[
            { value: 'cm', label: t('units.cm') },
            { value: 'ftin', label: t('family.ftIn') },
          ]}
        />
        {heightUnit === 'cm' ? (
          <TextField
            label={t('family.heightCm')}
            inputMode="decimal"
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
          />
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <TextField
              label={t('family.feet')}
              inputMode="numeric"
              value={ft}
              onChange={(e) => setFt(e.target.value)}
            />
            <TextField
              label={t('family.inches')}
              inputMode="numeric"
              value={inch}
              onChange={(e) => setInch(e.target.value)}
            />
          </div>
        )}
        <TextField
          label={t('family.weightKg')}
          inputMode="decimal"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
        />
      </fieldset>
      <AllergyEditor value={allergies} onChange={setAllergies} />
      <ConditionEditor value={conditions} onChange={setConditions} />
      <fieldset>
        <legend className="mb-2 text-md font-semibold">{t('family.color')}</legend>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 8 }, (_, i) => (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed palette
              key={i}
              type="button"
              aria-label={t('family.colorN', { n: i + 1 })}
              aria-pressed={colorIndex % 8 === i}
              onClick={() => setColorIndex(i)}
              style={memberColorStyle(i)}
              className={cn(
                'press size-12 rounded-full border-4 bg-[var(--m-tab)]',
                colorIndex % 8 === i ? 'border-ink' : 'border-surface',
              )}
            />
          ))}
        </div>
      </fieldset>
      <StickyActionsSpacer />
      <StickyActions className="md:max-w-sm lg:col-span-2">
        <Button block loading={busy} loadingLabel={t('action.saving')} onClick={save}>
          {t('family.saveProfile')}
        </Button>
      </StickyActions>
    </div>
  )
}

export function EditMemberPage({ memberId }: { memberId: string }) {
  const t = useT()
  const navigate = useNavigate()
  const member = useMember(memberId)
  return (
    <>
      <AppBar
        title={t('family.editProfile')}
        onBack={() => void navigate({ to: '/app/family/$memberId', params: { memberId } })}
      />
      {member.isPending ? (
        <div className="p-4">
          <FormSkeleton fields={5} />
        </div>
      ) : member.isError ? (
        <div className="p-4">
          <ErrorState message={errorMessage(member.error, t)} onRetry={() => void member.refetch()} />
        </div>
      ) : (
        <Form m={member.data} />
      )}
    </>
  )
}
