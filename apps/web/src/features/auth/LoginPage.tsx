import { LoginInput } from '@jotno/shared/schemas/auth'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { PublicShell } from '~/components/public/PublicShell'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { PasswordField } from '~/components/ui/PasswordField'
import { PhoneField } from '~/components/ui/PhoneField'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { useT } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { fieldError, useZodForm } from '~/lib/form'
import { getQueryClient } from '~/lib/query-client'

export function LoginPage({ next }: { next?: string | undefined }) {
  const t = useT()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useZodForm(LoginInput, { defaultValues: { phone: '', password: '', remember: true } })
  const { register, handleSubmit, formState } = form
  const e = (n: string) => fieldError(formState.errors, n, t)

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      const r = await api.post<{ mustChangePassword: boolean }>('/auth/login', values)
      getQueryClient().clear()
      if (r.mustChangePassword) await navigate({ to: '/set-password' })
      else await navigate({ to: next && next.startsWith('/app') ? next : '/app' })
    } catch (err) {
      setFormError(errorMessage(err, t))
    }
  })

  return (
    <PublicShell title={t('auth.login.title')}>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <PhoneField label={t('auth.phone')} placeholder="01XXX-XXXXXX" error={e('phone')} {...register('phone')} />
        <PasswordField
          label={t('auth.password')}
          autoComplete="current-password"
          error={e('password')}
          {...register('password')}
        />
        <Checkbox label={t('auth.login.remember')} {...register('remember')} />
        {formError ? (
          <p role="alert" className="rounded-card border border-high/30 bg-high-bg p-3 font-medium text-high">
            {formError}
          </p>
        ) : null}
        <div className="flex flex-col items-start gap-1">
          <Link to="/forgot" className="inline-flex min-h-11 items-center font-semibold text-primary underline">
            {t('auth.login.forgot')}
          </Link>
          <p className="text-ink-2">
            {t('auth.login.noAccount')}{' '}
            <Link to="/signup" className="font-semibold text-primary underline">
              {t('auth.signup.action')}
            </Link>
          </p>
        </div>
        <StickyActionsSpacer />
        <StickyActions>
          <Button type="submit" block loading={formState.isSubmitting} loadingLabel={t('auth.login.loggingIn')}>
            {t('auth.login.action')}
          </Button>
        </StickyActions>
      </form>
    </PublicShell>
  )
}
