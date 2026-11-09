import { passwordStrength, SignupInput } from '@jotno/shared/schemas/auth'
import { Link, useNavigate } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { PolicySheet } from '~/components/public/PolicySheet'
import { PublicShell } from '~/components/public/PublicShell'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { PasswordField } from '~/components/ui/PasswordField'
import { PhoneField } from '~/components/ui/PhoneField'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { ApiError, api, errorMessage } from '~/lib/api'
import { applyServerError, fieldError, useZodForm } from '~/lib/form'
import { getQueryClient } from '~/lib/query-client'

const STRENGTH = ['', 'weak', 'fair', 'good', 'strong'] as const

const SignupForm = SignupInput.extend({
  consentTerms: z.boolean().refine(Boolean, 'VALIDATION_FAILED'),
  consentAi: z.boolean().refine(Boolean, 'VALIDATION_FAILED'),
})

export function SignupPage() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const [showEmail, setShowEmail] = useState(false)
  const [policy, setPolicy] = useState<null | 'terms' | 'privacy'>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const form = useZodForm(SignupForm, {
    defaultValues: { name: '', phone: '', password: '', email: '', consentTerms: false, consentAi: false, locale },
  })
  const { register, handleSubmit, watch, formState } = form
  const pw = watch('password') ?? ''
  const level = passwordStrength(pw)
  const e = (n: string) => fieldError(formState.errors, n, t)
  const phoneTaken = formState.errors.phone?.message === 'PHONE_TAKEN'

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      await api.post('/auth/signup', { ...values, locale })
      getQueryClient().clear()
      await navigate({ to: '/app/onboarding' })
    } catch (err) {
      if (!applyServerError(form, err)) setFormError(errorMessage(err, t))
      if (err instanceof ApiError && err.code === 'PHONE_TAKEN') form.setFocus('phone')
    }
  })

  return (
    <PublicShell title={t('auth.signup.title')}>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <TextField label={t('auth.name')} autoComplete="name" error={e('name')} {...register('name')} />
        <div>
          <PhoneField label={t('auth.phone')} placeholder="01XXX-XXXXXX" error={e('phone')} {...register('phone')} />
          {phoneTaken ? (
            <Link to="/login" className="mt-1 inline-flex min-h-11 items-center font-semibold text-primary underline">
              {t('auth.signup.loginInstead')}
            </Link>
          ) : null}
        </div>
        <PasswordField
          label={t('auth.password')}
          hint={t('auth.passwordHint')}
          autoComplete="new-password"
          error={e('password')}
          strength={pw ? { level, label: t(`auth.strength.${STRENGTH[level] || 'weak'}`) } : null}
          {...register('password')}
        />
        {showEmail ? (
          <TextField
            label={t('auth.email')}
            optionalLabel={t('common.optional')}
            hint={t('auth.emailHint')}
            type="email"
            inputMode="email"
            autoComplete="email"
            error={e('email')}
            {...register('email')}
          />
        ) : (
          <button
            type="button"
            onClick={() => setShowEmail(true)}
            className="press flex min-h-12 items-start gap-1 py-3 text-left font-semibold text-primary"
          >
            <ChevronDown size={20} aria-hidden />
            {t('auth.signup.addEmail')}
          </button>
        )}
        <div className="space-y-2 rounded-card border border-line bg-surface p-3">
          <Checkbox
            label={
              <>
                {t('auth.signup.consentTermsBefore')}{' '}
                <button
                  type="button"
                  data-tap-exempt
                  className="font-semibold text-primary underline"
                  onClick={() => setPolicy('terms')}
                >
                  {t('legal.terms')}
                </button>{' '}
                {t('auth.signup.and')}{' '}
                <button
                  type="button"
                  data-tap-exempt
                  className="font-semibold text-primary underline"
                  onClick={() => setPolicy('privacy')}
                >
                  {t('legal.privacy')}
                </button>
                {t('auth.signup.consentTermsAfter')}
              </>
            }
            error={e('consentTerms') ? t('auth.signup.consentRequired') : undefined}
            {...register('consentTerms')}
          />
          <Checkbox
            label={t('auth.signup.consentAi')}
            error={e('consentAi') ? t('auth.signup.consentRequired') : undefined}
            {...register('consentAi')}
          />
        </div>
        {formError ? (
          <p role="alert" className="font-medium text-high">
            {formError}
          </p>
        ) : null}
        <p className="text-ink-2">
          {t('auth.signup.haveAccount')}{' '}
          <Link to="/login" className="font-semibold text-primary underline">
            {t('auth.login.action')}
          </Link>
        </p>
        <StickyActionsSpacer />
        <StickyActions>
          <Button type="submit" block loading={formState.isSubmitting} loadingLabel={t('auth.signup.creating')}>
            {t('auth.signup.action')}
          </Button>
        </StickyActions>
      </form>
      <PolicySheet kind={policy} onClose={() => setPolicy(null)} />
    </PublicShell>
  )
}
