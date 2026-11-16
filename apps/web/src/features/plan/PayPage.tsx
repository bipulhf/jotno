import { toBanglaDigits } from '@jotno/shared/digits'
import { formatTaka } from '@jotno/shared/format'
import { formatBdPhone } from '@jotno/shared/phone'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { Check, Copy, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { FormSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { ErrorState } from '~/components/ui/ErrorState'
import { OnlineButton } from '~/components/ui/OnlineButton'
import { PageContainer } from '~/components/ui/PageContainer'
import { PhoneField } from '~/components/ui/PhoneField'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { ApiError, api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { useMe } from '~/lib/queries'
import { planKey, usePlan } from './queries'

/** Upgrade with bKash Send Money (01 §12.2): amount, number to send to, steps, then the TrxID. */
export function PayPage({ planCode }: { planCode: string }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const qc = useQueryClient()
  const me = useMe()
  const q = usePlan()
  const [period, setPeriod] = useState<'month' | 'year'>('month')
  const [trx, setTrx] = useState('')
  const [sender, setSender] = useState('')
  const [errors, setErrors] = useState<{ trxId?: string; senderPhone?: string }>({})
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (me.data && !sender) setSender(me.data.user.phone.replace(/^\+880/, '0'))
  }, [me.data, sender])
  const back = () => (router.history.length > 1 ? router.history.back() : void navigate({ to: '/app/settings/plan' }))
  const offer = q.data?.offers.find((o) => o.code === planCode)
  const amount = offer ? (period === 'year' ? offer.priceYear : offer.priceMonth) : 0
  const num = (n: number) => (locale === 'bn' ? toBanglaDigits(n) : String(n))
  const save = offer ? offer.priceMonth * 12 - offer.priceYear : 0

  const submit = async () => {
    setErrors({})
    setBusy(true)
    try {
      await api.post('/plan/payments', { planCode, period, trxId: trx, senderPhone: sender, amountBdt: amount })
      await qc.invalidateQueries({ queryKey: planKey })
      toast.success(t('plan.pay.sent'))
      await navigate({ to: '/app/settings/plan', replace: true })
    } catch (e) {
      if (e instanceof ApiError && (e.code === 'TRXID_INVALID' || e.code === 'TRXID_DUPLICATE'))
        setErrors({ trxId: t(`errors.${e.code}`) })
      else if (e instanceof ApiError && e.code === 'PHONE_INVALID')
        setErrors({ senderPhone: t('errors.PHONE_INVALID') })
      else toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <AppBar title={t('plan.pay.title')} onBack={back} />
      <PageContainer size="default" className="py-5">
        {q.isPending ? (
          <FormSkeleton fields={2} />
        ) : q.isError || !offer ? (
          <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
            <div className="space-y-6">
              <fieldset className="animate-enter space-y-3">
                <legend className="mb-3 flex items-center gap-3 font-heading text-md font-semibold">
                  <StepBadge n={num(1)} />
                  {t('plan.pay.periodLabel')}
                </legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(['month', 'year'] as const).map((p) => {
                    const price = p === 'year' ? offer.priceYear : offer.priceMonth
                    return (
                      <label key={p} className="relative block cursor-pointer">
                        <input
                          type="radio"
                          name="period"
                          value={p}
                          checked={period === p}
                          onChange={() => setPeriod(p)}
                          className="peer sr-only"
                        />
                        <span className="flex min-h-28 flex-col justify-between gap-2 rounded-panel border-2 border-line bg-surface p-4 transition-colors peer-checked:border-primary peer-checked:bg-tint peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40 hover:border-line-strong">
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-semibold">
                              {p === 'year' ? t('plan.pay.yearShort') : t('plan.pay.monthShort')}
                            </span>
                            <span
                              aria-hidden
                              className={cn(
                                'inline-flex size-6 items-center justify-center rounded-full border-2',
                                period === p ? 'border-primary bg-primary text-on-primary' : 'border-line-strong/60',
                              )}
                            >
                              {period === p ? <Check size={14} strokeWidth={3} /> : null}
                            </span>
                          </span>
                          <span className="font-heading text-2xl font-bold tabular">{formatTaka(price, locale)}</span>
                          {p === 'year' && save > 0 ? (
                            <span className="self-start rounded-full bg-lime px-2.5 py-0.5 text-sm font-semibold text-on-accent">
                              {t('plan.saveYear', { amount: formatTaka(save, locale) })}
                            </span>
                          ) : (
                            <span className="text-sm text-ink-2">{t(`plan.period.${p}`)}</span>
                          )}
                        </span>
                      </label>
                    )
                  })}
                </div>
              </fieldset>

              <section
                className="animate-enter space-y-4"
                aria-labelledby="pay-how"
                style={{ '--i': 1 } as React.CSSProperties}
              >
                <h2 id="pay-how" className="flex items-center gap-3 font-heading text-md font-semibold">
                  <StepBadge n={num(2)} />
                  {t('plan.pay.howTitle')}
                </h2>
                <div className="relative overflow-hidden rounded-panel bg-primary p-5 text-on-primary md:p-6">
                  <span aria-hidden className="absolute -top-16 -right-12 size-44 rounded-full bg-peach/30" />
                  <div className="relative flex flex-col gap-4 min-[400px]:flex-row min-[400px]:items-end min-[400px]:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm text-on-primary/75">{t('plan.pay.sendTo')}</p>
                      <p
                        className="mt-1 font-heading text-[1.75rem] font-bold whitespace-nowrap tabular md:text-[2rem]"
                        data-testid="bkash-number"
                      >
                        {formatBdPhone(q.data.bkashNumber, locale)}
                      </p>
                      <p className="mt-2 inline-flex rounded-full bg-on-primary/15 px-3 py-1 text-sm font-semibold tabular">
                        {t('plan.pay.amount', { amount: formatTaka(amount, locale) })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(q.data.bkashNumber)
                          toast.success(t('plan.pay.copied'))
                        } catch {
                          toast.error(t('share.copyFailed'))
                        }
                      }}
                      className="press inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-full bg-on-primary px-4 font-semibold text-primary transition-opacity hover:opacity-90 min-[400px]:self-auto"
                    >
                      <Copy size={18} aria-hidden />
                      {t('plan.pay.copy')}
                    </button>
                  </div>
                </div>
                <ol className="relative space-y-4 pl-1">
                  {[1, 2, 3, 4].map((n) => (
                    <li key={n} className="relative flex gap-3">
                      {n < 4 ? (
                        <span aria-hidden className="absolute top-8 bottom-[-1rem] left-[13px] w-0.5 bg-line" />
                      ) : null}
                      <span className="relative inline-flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-surface text-sm font-semibold text-ink">
                        {num(n)}
                      </span>
                      <span className="pt-0.5">{t(`plan.pay.step${n}`, { amount: formatTaka(amount, locale) })}</span>
                    </li>
                  ))}
                </ol>
              </section>

              <section
                className="animate-enter space-y-4"
                aria-labelledby="pay-form"
                style={{ '--i': 2 } as React.CSSProperties}
              >
                <h2 id="pay-form" className="flex items-center gap-3 font-heading text-md font-semibold">
                  <StepBadge n={num(3)} />
                  {t('plan.pay.formTitle')}
                </h2>
                <div className="space-y-4 rounded-panel border border-line bg-surface p-4 md:p-5">
                  <TextField
                    label={t('plan.pay.trx')}
                    hint={t('plan.pay.trxHint')}
                    value={trx}
                    error={errors.trxId}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    maxLength={14}
                    onChange={(e) => setTrx(e.target.value.toUpperCase())}
                  />
                  <PhoneField
                    label={t('plan.pay.sender')}
                    value={sender}
                    error={errors.senderPhone}
                    onChange={(e) => setSender(e.target.value)}
                  />
                </div>
              </section>
            </div>

            <aside
              aria-labelledby="pay-summary"
              className="space-y-4 rounded-panel border border-line bg-surface p-5 shadow-soft lg:sticky lg:top-24"
            >
              <h2 id="pay-summary" className="font-heading text-md font-semibold">
                {t('plan.pay.summary')}
              </h2>
              <dl className="space-y-2 text-ink-2">
                <div className="flex items-center justify-between gap-3">
                  <dt>{t('plan.pay.planRow')}</dt>
                  <dd className="font-medium text-ink">{locale === 'bn' ? offer.nameBn : offer.nameEn}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt>{t('plan.pay.periodLabel')}</dt>
                  <dd className="font-medium text-ink">{t(`plan.period.${period}`)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-t border-line pt-3">
                  <dt className="font-semibold text-ink">{t('plan.pay.total')}</dt>
                  <dd className="font-heading text-2xl font-bold text-ink tabular">{formatTaka(amount, locale)}</dd>
                </div>
              </dl>
              <p className="flex items-start gap-2 text-sm text-ink-2">
                <ShieldCheck size={18} aria-hidden className="mt-0.5 shrink-0 text-success-ink" />
                {t('plan.pay.checkNote')}
              </p>
              <StickyActions className="md:mt-2">
                <OnlineButton
                  block
                  loading={busy}
                  loadingLabel={t('action.saving')}
                  disabled={!trx.trim()}
                  onClick={() => void submit()}
                >
                  {t('plan.pay.submit')}
                </OnlineButton>
              </StickyActions>
            </aside>
            <StickyActionsSpacer />
          </div>
        )}
      </PageContainer>
    </>
  )
}

function StepBadge({ n }: { n: string }) {
  return (
    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-on-primary">
      {n}
    </span>
  )
}
