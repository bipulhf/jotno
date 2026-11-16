import { isValidBdPhone } from '@jotno/shared/phone'
import type { Relation } from '@jotno/shared/schemas/family'
import type { AddMemberResult } from '@jotno/shared/types/api'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft, Bell, Check, House, type LucideIcon, Plus, Sparkles, UserRound, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { DateField } from '~/components/ui/DateField'
import { IconButton } from '~/components/ui/IconButton'
import { InstallPrompt } from '~/components/ui/InstallPrompt'
import { Logo } from '~/components/ui/Logo'
import { PhoneField } from '~/components/ui/PhoneField'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { TextField } from '~/components/ui/TextField'
import { BloodGroupPicker, LoginShareHelp, RelationPicker, SexPicker } from '~/features/family/fields'
import { useDocumentTitle } from '~/hooks/use-document-title'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { qk, useFamily, useMe } from '~/lib/queries'

const STEPS = 4
const STEP_IDS = ['family', 'you', 'members', 'finish'] as const

const STEP_ICONS: LucideIcon[] = [House, UserRound, Users, Sparkles]
const STEP_TONES = ['bg-lilac', 'bg-sun', 'bg-peach', 'bg-lime']

/** Four segments that fill as the steps are done, with the step names under them. */
function Progress({ step }: { step: number }) {
  const { t } = useI18n()
  return (
    <div className="space-y-2">
      <p className="sr-only">{t('onboarding.progress', { step: step + 1, total: STEPS })}</p>
      <ol aria-hidden className="grid grid-cols-4 gap-2">
        {STEP_IDS.map((id, i) => (
          <li key={id} className="min-w-0 space-y-1.5">
            <span className="block h-1.5 overflow-hidden rounded-full bg-line-strong/30">
              <span
                className={cn(
                  'block h-full rounded-full bg-primary transition-[width] duration-500',
                  i <= step ? 'w-full' : 'w-0',
                )}
              />
            </span>
            <span
              className={cn(
                'block text-[0.8125rem] leading-snug sm:text-sm',
                i === step ? 'font-semibold text-ink' : 'text-ink-2',
              )}
            >
              {t(`onboarding.step.${id}`)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** Desktop: the dark brand panel beside the form, with every step and where you are. */
function SidePanel({ step }: { step: number }) {
  const { t } = useI18n()
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col justify-between overflow-hidden bg-primary p-12 text-on-primary lg:flex">
      <span aria-hidden className="animate-drift absolute -top-24 -right-20 size-80 rounded-full bg-lilac opacity-30" />
      <span
        aria-hidden
        className="animate-drift absolute -right-20 -bottom-28 size-72 rounded-full bg-peach opacity-20"
        style={{ '--i': 1 } as React.CSSProperties}
      />
      <span
        aria-hidden
        className="animate-drift absolute top-[46%] right-12 size-20 rounded-full bg-lilac opacity-20"
        style={{ '--i': 2 } as React.CSSProperties}
      />
      <div className="relative flex items-center gap-2.5">
        <Logo inverse />
        <span className="font-heading text-xl font-bold">{t('app.name')}</span>
      </div>
      <div className="relative max-w-md space-y-4">
        <p className="font-heading text-[2.5rem] leading-[1.15] font-semibold tracking-tight">
          {t('onboarding.sideTitle')}
        </p>
        <p className="text-md text-on-primary/70">{t('onboarding.sideBody')}</p>
      </div>
      <ol aria-hidden className="relative space-y-2">
        {STEP_IDS.map((id, i) => {
          const Icon = STEP_ICONS[i] ?? House
          return (
            <li
              key={id}
              className={cn(
                'flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors',
                i === step ? 'bg-on-primary/10' : '',
              )}
            >
              <span
                className={cn(
                  'inline-flex size-9 items-center justify-center rounded-xl',
                  i < step ? 'bg-on-primary text-primary' : i === step ? 'bg-lilac text-on-accent' : 'bg-on-primary/10',
                )}
              >
                {i < step ? <Check size={18} /> : <Icon size={18} />}
              </span>
              <span className={cn(i === step ? 'font-semibold' : 'text-on-primary/70')}>
                {t(`onboarding.step.${id}`)}
              </span>
            </li>
          )
        })}
      </ol>
    </aside>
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

  const Icon = STEP_ICONS[step] ?? House
  const titles = [
    t('onboarding.s1.title'),
    t('onboarding.s2.title'),
    t('onboarding.s3.title'),
    t('onboarding.s4.title'),
  ]
  const bodies = [t('onboarding.s1.body'), t('onboarding.s2.body'), t('onboarding.s3.body'), t('onboarding.s4.body')]
  const panel = 'rounded-panel border border-line bg-surface p-5 shadow-soft md:p-6'
  useDocumentTitle(titles[step])

  return (
    <div className="min-h-dvh bg-bg lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <SidePanel step={step} />
      <div className="mx-auto flex w-full max-w-xl flex-col px-4 pt-3 pb-6 md:pt-8 lg:min-h-dvh lg:justify-center lg:px-10 lg:py-12">
        <div className="flex min-h-12 items-center justify-between gap-3">
          {step > 0 ? (
            <IconButton
              label={t('action.back')}
              icon={<ArrowLeft size={22} aria-hidden />}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            />
          ) : (
            <span className="flex items-center gap-2 lg:invisible">
              <Logo size="sm" />
              <span className="font-heading text-lg font-bold text-heading">{t('app.name')}</span>
            </span>
          )}
          {step > 0 && step < STEPS - 1 ? (
            <Button variant="ghost" size="sm" onClick={next}>
              {step === 2 ? t('onboarding.later') : t('action.skip')}
            </Button>
          ) : null}
        </div>
        <div className="mt-3">
          <Progress step={step} />
        </div>

        <div key={step} className="animate-enter mt-8 space-y-6">
          <div className="flex items-start gap-4">
            <span
              className={cn(
                'inline-flex size-14 shrink-0 items-center justify-center rounded-2xl text-on-accent shadow-soft',
                STEP_TONES[step],
              )}
            >
              <Icon size={28} aria-hidden />
            </span>
            <div className="min-w-0 space-y-1.5">
              <h1 className="font-heading text-2xl leading-tight font-semibold text-heading md:text-[2rem]">
                {titles[step]}
              </h1>
              <p className="text-ink-2">{bodies[step]}</p>
            </div>
          </div>

          {step === 0 ? (
            <section className={panel}>
              <TextField
                label={t('onboarding.s1.label')}
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
              />
            </section>
          ) : null}

          {step === 1 ? (
            <section className={cn(panel, 'space-y-6')}>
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
            <>
              {added.length > 0 ? (
                <ul className="space-y-3">
                  {added.map((a) => (
                    <li key={a.name} className="animate-pop space-y-2 rounded-card border border-line bg-surface p-3">
                      <p className="flex items-center gap-3 font-medium">
                        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-success-bg text-success-ink">
                          <Check size={18} aria-hidden />
                        </span>
                        {t('onboarding.s3.added', { name: a.name })}
                      </p>
                      {a.phone ? <LoginShareHelp name={a.name} phone={a.phone} /> : null}
                    </li>
                  ))}
                </ul>
              ) : null}
              <section className={cn(panel, 'space-y-5')}>
                <RelationPicker
                  value={draft.relation}
                  onChange={(r) => setDraft((d) => ({ ...d, relation: r }))}
                  error={draftErrors.relation}
                  inline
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
                <Button
                  variant="secondary"
                  block
                  icon={<Plus size={20} aria-hidden />}
                  loading={busy}
                  onClick={addPerson}
                >
                  {t('onboarding.s3.add')}
                </Button>
              </section>
            </>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <InstallPrompt forceVisible />
              <section className={cn(panel, 'space-y-3')}>
                <div className="flex items-start gap-3">
                  <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-sun text-on-accent">
                    <Bell size={22} aria-hidden />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <h2 className="text-md font-semibold">{t('onboarding.s4.notifTitle')}</h2>
                    <p className="text-ink-2">{t('onboarding.s4.notifBody')}</p>
                  </div>
                </div>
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
              </section>
            </div>
          ) : null}
        </div>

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
    </div>
  )
}
