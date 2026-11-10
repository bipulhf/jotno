import { toLatinDigits } from '@jotno/shared/digits'
import { AddMemberInput } from '@jotno/shared/schemas/family'
import type { AddMemberResult } from '@jotno/shared/types/api'
import { useQueryClient } from '@tanstack/react-query'
import { CircleCheck, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Controller } from 'react-hook-form'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { DateField } from '~/components/ui/DateField'
import { PhoneField } from '~/components/ui/PhoneField'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { Sheet } from '~/components/ui/Sheet'
import { TextField } from '~/components/ui/TextField'
import { useT } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { applyServerError, fieldError, useZodForm } from '~/lib/form'
import { qk } from '~/lib/queries'
import { LoginShareHelp, RelationPicker, SexPicker } from './fields'

type SheetProps = { open: boolean; onOpenChange: (open: boolean) => void }

/** Add a family member in a modal (bottom sheet on phones); a fresh form every time it opens. */
export function AddMemberSheet({ open, onOpenChange }: SheetProps) {
  const [session, setSession] = useState(0)
  useEffect(() => {
    if (open) return
    // after the closing animation, start over with an empty form
    const id = setTimeout(() => setSession((n) => n + 1), 400)
    return () => clearTimeout(id)
  }, [open])
  return <AddMemberContent key={session} open={open} onOpenChange={onOpenChange} />
}

function AddMemberContent({ open, onOpenChange }: SheetProps) {
  const t = useT()
  const qc = useQueryClient()
  const [result, setResult] = useState<AddMemberResult | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [exactDob, setExactDob] = useState(true)
  const form = useZodForm(AddMemberInput, {
    defaultValues: { kind: 'profile', name: '', dob: null, approxAge: null, sex: null },
  })
  const { register, control, handleSubmit, formState, watch, setValue } = form
  const kind = watch('kind')
  const e = (n: string) => fieldError(formState.errors, n, t)

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null)
    try {
      const r = await api.post<AddMemberResult>('/members', v)
      await qc.invalidateQueries({ queryKey: qk.family })
      await qc.invalidateQueries({ queryKey: qk.familyInvitations })
      setResult(r)
    } catch (err) {
      if (!applyServerError(form, err)) setFormError(errorMessage(err, t))
    }
  })

  if (result) {
    return (
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title={t('family.addMember')}
        footer={
          <>
            <Button onClick={() => onOpenChange(false)}>{t('action.done')}</Button>
            <Button
              variant="ghost"
              onClick={() => {
                form.reset()
                setResult(null)
              }}
            >
              {t('family.addAnother')}
            </Button>
          </>
        }
      >
        <div className="space-y-5 py-2">
          {result.kind === 'created' ? (
            <>
              <p className="flex items-center gap-2 text-md font-semibold" role="status">
                <CircleCheck size={24} aria-hidden className="text-success" />
                {t('family.added', { name: result.member.name })}
              </p>
              {result.member.phone ? <LoginShareHelp name={result.member.name} phone={result.member.phone} /> : null}
            </>
          ) : (
            <Card tone="tinted" className="flex gap-3 p-4" role="status">
              <Send size={22} aria-hidden className="shrink-0 text-primary" />
              <p>{t('family.invited', { name: result.invitation.inviteeName })}</p>
            </Card>
          )}
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('family.addMember')}
      size="full"
      footer={
        <Button
          type="submit"
          form="add-member-form"
          block
          loading={formState.isSubmitting}
          loadingLabel={t('action.saving')}
        >
          {kind === 'login' ? t('family.addWithLogin') : t('family.addProfile')}
        </Button>
      }
    >
      <form id="add-member-form" onSubmit={onSubmit} noValidate className="space-y-6 py-2">
        <Controller
          control={control}
          name="kind"
          render={({ field }) => (
            <div className="space-y-2">
              <p className="font-medium">{t('family.canThisPersonLogIn')}</p>
              <SegmentedControl
                label={t('family.canThisPersonLogIn')}
                value={field.value}
                onChange={field.onChange}
                segments={[
                  { value: 'profile', label: t('family.kindProfile') },
                  { value: 'login', label: t('family.kindLogin') },
                ]}
              />
              <p className="text-sm text-ink-2">
                {field.value === 'login' ? t('family.kindLoginHint') : t('family.kindProfileHint')}
              </p>
            </div>
          )}
        />
        <TextField label={t('family.name')} autoComplete="off" error={e('name')} {...register('name')} />
        <Controller
          control={control}
          name="relation"
          render={({ field }) => (
            <RelationPicker value={field.value ?? null} onChange={field.onChange} error={e('relation')} inline />
          )}
        />
        {kind === 'login' ? (
          <PhoneField label={t('auth.phone')} placeholder="01XXX-XXXXXX" error={e('phone')} {...register('phone')} />
        ) : null}
        <div className="space-y-2">
          {exactDob ? (
            <Controller
              control={control}
              name="dob"
              render={({ field }) => (
                <DateField
                  label={t('family.dob')}
                  optionalLabel={t('common.optional')}
                  value={field.value}
                  onChange={field.onChange}
                  max={new Date().toISOString().slice(0, 10)}
                />
              )}
            />
          ) : (
            <TextField
              label={t('family.approxAge')}
              optionalLabel={t('common.optional')}
              inputMode="numeric"
              onChange={(ev) => {
                const n = Number.parseInt(toLatinDigits(ev.target.value), 10)
                setValue('approxAge', Number.isFinite(n) ? n : null)
              }}
            />
          )}
          <button
            type="button"
            className="inline-flex min-h-11 items-center font-semibold text-primary underline"
            onClick={() => {
              setExactDob((x) => !x)
              setValue('dob', null)
              setValue('approxAge', null)
            }}
          >
            {exactDob ? t('family.dontKnowDob') : t('family.knowDob')}
          </button>
        </div>
        <Controller
          control={control}
          name="sex"
          render={({ field }) => <SexPicker value={field.value} onChange={field.onChange} />}
        />
        {formError ? (
          <p role="alert" className="font-medium text-high">
            {formError}
          </p>
        ) : null}
      </form>
    </Sheet>
  )
}
