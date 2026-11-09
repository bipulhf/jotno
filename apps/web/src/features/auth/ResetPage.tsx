import { passwordSchema } from '@jotno/shared/schemas/common'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { CircleCheck } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { PublicShell } from '~/components/public/PublicShell'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { ErrorState } from '~/components/ui/ErrorState'
import { PasswordField } from '~/components/ui/PasswordField'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { useT } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { applyServerError, fieldError, useZodForm } from '~/lib/form'

const Form = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'PASSWORD_MISMATCH' })

export function ResetPage({ token }: { token: string }) {
  const t = useT()
  const [done, setDone] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const check = useQuery({
    queryKey: ['reset-token', token],
    queryFn: () => api.get(`/auth/reset/${encodeURIComponent(token)}`),
    retry: false,
  })
  const form = useZodForm(Form, { defaultValues: { password: '', confirm: '' } })
  const e = (n: string) =>
    form.formState.errors.confirm && n === 'confirm'
      ? t('auth.setPassword.mismatch')
      : fieldError(form.formState.errors, n, t)
  const onSubmit = form.handleSubmit(async (v) => {
    setFormError(null)
    try {
      await api.post('/auth/reset', { token, password: v.password })
      setDone(true)
    } catch (err) {
      if (!applyServerError(form, err)) setFormError(errorMessage(err, t))
    }
  })
  return (
    <PublicShell title={check.isError ? t('auth.reset.invalidTitle') : t('auth.reset.title')}>
      {check.isPending ? (
        <ListSkeleton rows={1} label={t('state.loading')} />
      ) : check.isError ? (
        <div className="space-y-4">
          <ErrorState message={errorMessage(check.error, t)} />
          <Link
            to="/forgot"
            className="press inline-flex min-h-12 w-full items-center justify-center rounded-input bg-primary font-semibold text-on-primary"
          >
            {t('auth.reset.requestNew')}
          </Link>
        </div>
      ) : done ? (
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
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <PasswordField
            label={t('auth.setPassword.new')}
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
          <Button type="submit" block loading={form.formState.isSubmitting} loadingLabel={t('action.saving')}>
            {t('auth.reset.action')}
          </Button>
        </form>
      )}
    </PublicShell>
  )
}
