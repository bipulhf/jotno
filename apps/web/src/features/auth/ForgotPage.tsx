import { ForgotInput } from '@jotno/shared/schemas/auth'
import { Link } from '@tanstack/react-router'
import { CircleCheck, Users } from 'lucide-react'
import { useState } from 'react'
import { PublicShell } from '~/components/public/PublicShell'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { PhoneField } from '~/components/ui/PhoneField'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { useT } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { fieldError, useZodForm } from '~/lib/form'
import { ForgotSmsForm } from './ForgotSmsForm'

export function ForgotPage() {
  const t = useT()
  const [sent, setSent] = useState(false)
  const [smsPhone, setSmsPhone] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const form = useZodForm(ForgotInput, { defaultValues: { phone: '' } })
  const onSubmit = form.handleSubmit(async (v) => {
    setFormError(null)
    try {
      const r = await api.post<{ sms: boolean }>('/auth/forgot', v)
      if (r.sms) setSmsPhone(v.phone)
      else setSent(true)
    } catch (err) {
      setFormError(errorMessage(err, t))
    }
  })
  return (
    <PublicShell title={t('auth.forgot.title')}>
      {smsPhone ? (
        <ForgotSmsForm phone={smsPhone} />
      ) : sent ? (
        <Card tone="tinted" className="flex gap-3 p-4" role="status">
          <CircleCheck size={24} aria-hidden className="shrink-0 text-success" />
          <p>{t('auth.forgot.sent')}</p>
        </Card>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <p className="text-ink-2">{t('auth.forgot.body')}</p>
          <PhoneField
            label={t('auth.phone')}
            placeholder="01XXX-XXXXXX"
            error={fieldError(form.formState.errors, 'phone', t)}
            {...form.register('phone')}
          />
          {formError ? (
            <p role="alert" className="font-medium text-high">
              {formError}
            </p>
          ) : null}
          <StickyActionsSpacer />
          <StickyActions>
            <Button type="submit" block loading={form.formState.isSubmitting} loadingLabel={t('auth.forgot.sending')}>
              {t('auth.forgot.action')}
            </Button>
          </StickyActions>
        </form>
      )}
      <Card className="mt-6 flex gap-3 p-4">
        <Users size={24} aria-hidden className="shrink-0 text-primary" />
        <p className="text-ink">{t('auth.forgot.askAdmin')}</p>
      </Card>
      <Link to="/login" className="mt-4 inline-flex min-h-12 items-center font-semibold text-primary underline">
        {t('auth.backToLogin')}
      </Link>
    </PublicShell>
  )
}
