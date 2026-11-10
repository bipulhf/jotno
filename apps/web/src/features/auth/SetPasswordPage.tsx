import { passwordStrength } from '@jotno/shared/schemas/auth'
import { passwordSchema } from '@jotno/shared/schemas/common'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { z } from 'zod'
import { PublicShell } from '~/components/public/PublicShell'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { PasswordField } from '~/components/ui/PasswordField'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { useT } from '~/i18n/context'
import { ApiError, api, errorMessage } from '~/lib/api'
import { applyServerError, fieldError, useZodForm } from '~/lib/form'
import { logout } from '~/lib/logout'
import { qk } from '~/lib/queries'
import { getQueryClient } from '~/lib/query-client'

const STRENGTH = ['weak', 'weak', 'fair', 'good', 'strong'] as const

const Form = z
  .object({ currentPassword: z.string().min(1, 'VALIDATION_FAILED'), newPassword: passwordSchema, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'PASSWORD_MISMATCH' })

/** Forced change (admin-created accounts) — also used after an admin reset. */
export function SetPasswordPage({ phoneLocal }: { phoneLocal: string | null }) {
  const t = useT()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useZodForm(Form, { defaultValues: { currentPassword: phoneLocal ?? '', newPassword: '', confirm: '' } })
  // Accounts a family admin creates or resets start with the mobile number as password, so it is sent
  // for them. Others (the platform admin) have a temporary password of their own: ask for it.
  const [askCurrent, setAskCurrent] = useState(!phoneLocal)
  const { register, handleSubmit, formState, watch } = form
  const e = (n: string) =>
    formState.errors.confirm && n === 'confirm' ? t('auth.setPassword.mismatch') : fieldError(formState.errors, n, t)
  const pw = watch('newPassword') ?? ''

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null)
    try {
      await api.post('/auth/change-password', {
        currentPassword: v.currentPassword,
        newPassword: v.newPassword,
        signOutOthers: true,
      })
      await getQueryClient().invalidateQueries({ queryKey: qk.me })
      await navigate({ to: '/app' })
    } catch (err) {
      if (!askCurrent && err instanceof ApiError && err.code === 'WRONG_PASSWORD') {
        form.setValue('currentPassword', '')
        setAskCurrent(true)
        setFormError(t('auth.setPassword.askCurrent'))
        return
      }
      if (!applyServerError(form, err)) setFormError(errorMessage(err, t))
    }
  })

  return (
    <PublicShell title={t('auth.setPassword.title')}>
      <Card tone="tinted" className="mb-6 p-4">
        <p className="text-ink">{t('auth.setPassword.body')}</p>
      </Card>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {!askCurrent ? (
          <input type="hidden" {...register('currentPassword')} />
        ) : (
          <PasswordField
            label={t('auth.setPassword.current')}
            autoComplete="current-password"
            error={e('currentPassword')}
            {...register('currentPassword')}
          />
        )}
        <PasswordField
          label={t('auth.setPassword.new')}
          hint={t('auth.setPassword.hint')}
          autoComplete="new-password"
          error={e('newPassword')}
          strength={
            pw ? { level: passwordStrength(pw), label: t(`auth.strength.${STRENGTH[passwordStrength(pw)]}`) } : null
          }
          {...register('newPassword')}
        />
        <PasswordField
          label={t('auth.setPassword.confirm')}
          autoComplete="new-password"
          error={e('confirm')}
          {...register('confirm')}
        />
        {formError ? (
          <p role="alert" className="font-medium text-high">
            {formError}
          </p>
        ) : null}
        <p className="text-sm text-ink-2">{t('auth.setPassword.consentNote')}</p>
        <Button variant="ghost" onClick={() => void logout()}>
          {t('auth.logout')}
        </Button>
        <StickyActionsSpacer />
        <StickyActions>
          <Button type="submit" block loading={formState.isSubmitting} loadingLabel={t('action.saving')}>
            {t('auth.setPassword.action')}
          </Button>
        </StickyActions>
      </form>
    </PublicShell>
  )
}
