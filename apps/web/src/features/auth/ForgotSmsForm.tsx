import { ResetBySmsInput } from '@jotno/shared/schemas/auth'
import { Link } from '@tanstack/react-router'
import { CircleCheck } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { PasswordField } from '~/components/ui/PasswordField'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { TextField } from '~/components/ui/TextField'
import { useT } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { applyServerError, fieldError, useZodForm } from '~/lib/form'

const Form = ResetBySmsInput.extend({ confirm: z.string() }).refine((v) => v.password === v.confirm, {
  path: ['confirm'],
  message: 'PASSWORD_MISMATCH',
})

/** Second step of "forgot password" when the code went out by SMS: the code and a new password. */
export function ForgotSmsForm({ phone }: { phone: string }) {
  const t = useT()
  const [done, setDone] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const form = useZodForm(Form, { defaultValues: { phone, code: '', password: '', confirm: '' } })
  const e = (n: string) =>
    form.formState.errors.confirm && n === 'confirm'
      ? t('auth.setPassword.mismatch')
      : fieldError(form.formState.errors, n, t)
  const onSubmit = form.handleSubmit(async (v) => {
    setFormError(null)
    try {
      await api.post('/auth/reset-sms', { phone: v.phone, code: v.code, password: v.password })
      setDone(true)
    } catch (err) {
      if (!applyServerError(form, err)) setFormError(errorMessage(err, t))
    }
  })
  if (done)
    return (
      <Card tone="tinted" className="space-y-4 p-4" role="status">
        <p className="flex gap-2">
          <CircleCheck size={24} aria-hidden className="shrink-0 text-success" />
          {t('auth.reset.done')}
        </p>
        <Link
          to="/login"
          className="press inline-flex min-h-12 w-full items-center justify-center rounded-input bg-primary font-semibold text-on-primary"
        >
          {t('auth.login.action')}
        </Link>
      </Card>
    )
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <p className="text-ink-2" role="status">
        {t('auth.forgot.smsBody')}
      </p>
      <TextField
        label={t('auth.code.label')}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={8}
        error={e('code')}
        {...form.register('code')}
      />
      <PasswordField
        label={t('auth.setPassword.new')}
        hint={t('auth.setPassword.hint')}
        autoComplete="new-password"
        error={e('password')}
        {...form.register('password')}
      />
      <PasswordField
        label={t('auth.setPassword.confirm')}
        autoComplete="new-password"
        error={e('confirm')}
        {...form.register('confirm')}
      />
      {formError ? (
        <p role="alert" className="font-medium text-high">
          {formError}
        </p>
      ) : null}
      <StickyActionsSpacer />
      <StickyActions>
        <Button type="submit" block loading={form.formState.isSubmitting} loadingLabel={t('action.saving')}>
          {t('auth.reset.action')}
        </Button>
      </StickyActions>
    </form>
  )
}
