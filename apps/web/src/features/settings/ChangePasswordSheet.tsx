import { passwordSchema } from '@jotno/shared/schemas/common'
import { useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { PasswordField } from '~/components/ui/PasswordField'
import { Sheet } from '~/components/ui/Sheet'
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

const DEFAULTS = { currentPassword: '', newPassword: '', confirm: '', signOutOthers: true }

/** Settings → Change password, in a sheet over settings. */
export function ChangePasswordSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useT()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useZodForm(Form, { defaultValues: DEFAULTS })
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
      form.reset(DEFAULTS)
      onOpenChange(false)
    } catch (err) {
      if (!applyServerError(form, err)) setFormError(errorMessage(err, t))
    }
  })
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          form.reset(DEFAULTS)
          setFormError(null)
        }
        onOpenChange(o)
      }}
      title={t('settings.password')}
      footer={
        <Button
          type="submit"
          form="change-password"
          block
          loading={form.formState.isSubmitting}
          loadingLabel={t('action.saving')}
        >
          {t('settings.changePassword')}
        </Button>
      }
    >
      <form id="change-password" onSubmit={onSubmit} noValidate className="space-y-5">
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
          <p role="alert" className="font-medium text-high">
            {formError}
          </p>
        ) : null}
      </form>
    </Sheet>
  )
}
