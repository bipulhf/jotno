import { isValidBdPhone } from '@jotno/shared/phone'
import type { Relation } from '@jotno/shared/schemas/family'
import type { AddMemberResult } from '@jotno/shared/types/api'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Bell, Check, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { Checkbox } from '~/components/ui/Checkbox'
import { DateField } from '~/components/ui/DateField'
import { InstallPrompt } from '~/components/ui/InstallPrompt'
import { PhoneField } from '~/components/ui/PhoneField'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { TextField } from '~/components/ui/TextField'
import { BloodGroupPicker, LoginShareHelp, RelationPicker, SexPicker } from '~/features/family/fields'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { qk, useFamily, useMe } from '~/lib/queries'

const STEPS = 4

function Dots({ step }: { step: number }) {
  const { t } = useI18n()
  return (
    <div
      className="flex items-center gap-2"
      role="img"
      aria-label={t('onboarding.progress', { step: step + 1, total: STEPS })}
    >
      {Array.from({ length: STEPS }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed dots
        <span
          key={i}
          className={cn(
            'h-2 rounded-full transition-all',
            i === step ? 'w-6 bg-primary' : i < step ? 'w-2 bg-primary/60' : 'w-2 bg-line-strong/40',
          )}
        />
      ))}
    </div>
  )
}

type Draft = { relation: Relation | null; name: string; canLogin: boolean; phone: string }
const emptyDraft = (): Draft => ({ relation: null, name: '', canLogin: false, phone: '' })

export function OnboardingPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const family = useFamily()
  const me = useMe()
  const [step, setStep] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [familyName, setFamilyName] = useState('')
  const [dob, setDob] = useState<string | null>(null)
  const [sex, setSex] = useState<'male' | 'female' | 'other' | null>(null)
  const [blood, setBlood] = useState<string | null>(null)
  const [allergy, setAllergy] = useState('')
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [draftErrors, setDraftErrors] = useState<Partial<Record<keyof Draft, string>>>({})
  const [added, setAdded] = useState<{ name: string; phone: string | null }[]>([])
  const [notif, setNotif] = useState<NotificationPermission | 'unsupported'>('default')

  useEffect(() => {
    if (family.data && !familyName) setFamilyName(family.data.name)
  }, [family.data, familyName])
  useEffect(() => {
    setNotif(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)
  }, [])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }

  const next = () => setStep((s) => Math.min(STEPS - 1, s + 1))
  const finish = async () => {
    await qc.invalidateQueries({ queryKey: qk.family })
    await navigate({ to: '/app' })
  }

  const saveStep = () =>
    run(async () => {
      if (step === 0) {
        if (!familyName.trim()) {
          setError(t('onboarding.familyNameRequired'))
          return
        }
        await api.patch('/family', { name: familyName.trim() })
      }
      if (step === 1 && me.data) {
        const body: Record<string, unknown> = {}
        if (dob) body.dob = dob
        if (sex) body.sex = sex
        if (blood) body.bloodGroup = blood
        if (allergy.trim()) body.allergies = [{ name: allergy.trim(), severity: 'moderate' }]
        if (Object.keys(body).length) await api.patch(`/members/${me.data.memberId}`, body)
      }
      if (step === STEPS - 1) return finish()
      next()
    })

  const addPerson = () =>
    run(async () => {
      const errs: Partial<Record<keyof Draft, string>> = {}
      if (!draft.relation) errs.relation = t('onboarding.pickRelation')
      if (!draft.name.trim()) errs.name = t('errors.VALIDATION_FAILED')
      if (draft.canLogin && !isValidBdPhone(draft.phone)) errs.phone = t('errors.PHONE_INVALID')
      setDraftErrors(errs)
      if (Object.keys(errs).length) return
      const body = draft.canLogin
        ? { kind: 'login', name: draft.name.trim(), relation: draft.relation, phone: draft.phone }
        : { kind: 'profile', name: draft.name.trim(), relation: draft.relation }
      const r = await api.post<AddMemberResult>('/members', body)
      setAdded((a) => [...a, { name: draft.name.trim(), phone: r.kind === 'created' ? r.member.phone : null }])
      setDraft(emptyDraft())
      await qc.invalidateQueries({ queryKey: qk.family })
    })

  return (
    <div className="mx-auto min-h-dvh max-w-md px-4 pt-6">
      <div className="mb-6 flex items-center justify-between gap-3">
        <Dots step={step} />
        {step > 0 && step < STEPS - 1 ? (
          <Button variant="ghost" size="sm" onClick={next}>
            {step === 2 ? t('onboarding.later') : t('action.skip')}
          </Button>
        ) : null}
      </div>

      {step === 0 ? (
        <section className="space-y-5">
          <h1 className="text-xl font-semibold">{t('onboarding.s1.title')}</h1>
          <p className="text-ink-2">{t('onboarding.s1.body')}</p>
          <TextField
            label={t('onboarding.s1.label')}
            value={familyName}
            onChange={(e) => setFamilyName(e.target.value)}
          />
        </section>
      ) : null}

      {step === 1 ? (
        <section className="space-y-6">
          <h1 className="text-xl font-semibold">{t('onboarding.s2.title')}</h1>
          <DateField
            label={t('family.dob')}
            value={dob}
            onChange={setDob}
            max={new Date().toISOString().slice(0, 10)}
          />
          <SexPicker value={sex} onChange={setSex} />
          <BloodGroupPicker value={blood} onChange={setBlood} />
          <TextField
            label={t('onboarding.s2.allergy')}
            optionalLabel={t('common.optional')}
            hint={t('onboarding.s2.allergyHint')}
            value={allergy}
            onChange={(e) => setAllergy(e.target.value)}
          />
        </section>
      ) : null}

      {step === 2 ? (
        <section className="space-y-5">
          <h1 className="text-xl font-semibold">{t('onboarding.s3.title')}</h1>
          {added.length > 0 ? (
            <ul className="space-y-3">
              {added.map((a) => (
                <li key={a.name} className="space-y-2">
                  <p className="flex items-center gap-2 font-medium">
                    <Check size={18} aria-hidden className="text-success" />
                    {t('onboarding.s3.added', { name: a.name })}
                  </p>
                  {a.phone ? <LoginShareHelp name={a.name} phone={a.phone} /> : null}
                </li>
              ))}
            </ul>
          ) : null}
          <Card className="space-y-4 p-4">
            <RelationPicker
              value={draft.relation}
              onChange={(r) => setDraft((d) => ({ ...d, relation: r }))}
              error={draftErrors.relation}
            />
            <TextField
              label={t('family.name')}
              value={draft.name}
              error={draftErrors.name}
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
            />
            <Checkbox
              label={t('onboarding.s3.canLogin')}
              checked={draft.canLogin}
              onChange={(e) => setDraft((d) => ({ ...d, canLogin: e.target.checked }))}
            />
            {draft.canLogin ? (
              <PhoneField
                label={t('auth.phone')}
                value={draft.phone}
                error={draftErrors.phone}
                onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))}
              />
            ) : null}
            <Button variant="secondary" block icon={<Plus size={20} aria-hidden />} loading={busy} onClick={addPerson}>
              {t('onboarding.s3.add')}
            </Button>
          </Card>
        </section>
      ) : null}

      {step === 3 ? (
        <section className="space-y-5">
          <h1 className="text-xl font-semibold">{t('onboarding.s4.title')}</h1>
          <InstallPrompt forceVisible />
          <Card className="space-y-3 p-4">
            <h2 className="text-md font-semibold">{t('onboarding.s4.notifTitle')}</h2>
            <p className="text-ink-2">{t('onboarding.s4.notifBody')}</p>
            {notif === 'granted' ? (
              <p className="flex items-center gap-2 font-medium text-success-ink">
                <Check size={18} aria-hidden />
                {t('onboarding.s4.notifOn')}
              </p>
            ) : (
              <Button
                variant="secondary"
                icon={<Bell size={20} aria-hidden />}
                disabled={notif === 'unsupported' || notif === 'denied'}
                onClick={async () => setNotif(await Notification.requestPermission())}
              >
                {notif === 'denied' ? t('onboarding.s4.notifDenied') : t('onboarding.s4.notifAction')}
              </Button>
            )}
          </Card>
        </section>
      ) : null}

      {error ? (
        <p role="alert" className="mt-4 font-medium text-high">
          {error}
        </p>
      ) : null}
      <StickyActionsSpacer />
      <StickyActions>
        <Button block loading={busy && step !== 2} onClick={saveStep}>
          {step === STEPS - 1 ? t('onboarding.finish') : t('action.next')}
        </Button>
      </StickyActions>
    </div>
  )
}
