import { passwordSchema } from '@jotno/shared/schemas/common'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { PasswordField } from '~/components/ui/PasswordField'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { useT } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { applyServerError, fieldError, useZodForm } from '~/lib/form'

const Form = z
  .object({
    currentPassword: z.string().min(1, 'VALIDATION_FAILED'),
    newPassword: passwordSchema,
    confirm: z.string(),
    signOutOthers: z.boolean(),
  })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'PASSWORD_MISMATCH' })

export function ChangePasswordPage() {
  const t = useT()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useZodForm(Form, {
    defaultValues: { currentPassword: '', newPassword: '', confirm: '', signOutOthers: true },
  })
  const e = (n: string) =>
    form.formState.errors.confirm && n === 'confirm'
      ? t('auth.setPassword.mismatch')
      : fieldError(form.formState.errors, n, t)
  const onSubmit = form.handleSubmit(async (v) => {
    setFormError(null)
    try {
      await api.post('/auth/change-password', {
        currentPassword: v.currentPassword,
        newPassword: v.newPassword,
        signOutOthers: v.signOutOthers,
      })
      toast.success(t('settings.passwordChanged'))
      await navigate({ to: '/app/settings' })
    } catch (err) {
      if (!applyServerError(form, err)) setFormError(errorMessage(err, t))
    }
  })
  return (
    <>
      <AppBar title={t('settings.password')} onBack={() => void navigate({ to: '/app/settings' })} />
      <form
        onSubmit={onSubmit}
        noValidate
        className="w-full grid items-start gap-6 px-4 py-5 md:px-6 lg:grid-cols-2 lg:gap-x-8 lg:px-8"
      >
        <PasswordField
          label={t('auth.setPassword.current')}
          autoComplete="current-password"
          error={e('currentPassword')}
          {...form.register('currentPassword')}
        />
        <PasswordField
          label={t('auth.setPassword.new')}
          hint={t('auth.passwordHint')}
          autoComplete="new-password"
          error={e('newPassword')}
          {...form.register('newPassword')}
        />
        <PasswordField
          label={t('auth.setPassword.confirm')}
          autoComplete="new-password"
          error={e('confirm')}
          {...form.register('confirm')}
        />
        <Checkbox label={t('settings.signOutOthers')} {...form.register('signOutOthers')} />
        {formError ? (
          <p role="alert" className="font-medium text-high lg:col-span-2">
            {formError}
          </p>
        ) : null}
        <StickyActionsSpacer />
        <StickyActions className="md:max-w-sm lg:col-span-2">
          <Button type="submit" block loading={form.formState.isSubmitting} loadingLabel={t('action.saving')}>
            {t('settings.changePassword')}
          </Button>
        </StickyActions>
      </form>
    </>
  )
}
