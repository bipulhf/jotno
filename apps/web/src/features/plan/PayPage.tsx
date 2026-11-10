import { toBanglaDigits } from '@jotno/shared/digits'
import { formatTaka } from '@jotno/shared/format'
import { formatBdPhone } from '@jotno/shared/phone'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { OnlineButton } from '~/components/ui/OnlineButton'
import { PhoneField } from '~/components/ui/PhoneField'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { ApiError, api, errorMessage } from '~/lib/api'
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
      <div className="mx-auto max-w-md space-y-5 px-4 py-4">
        {q.isPending ? (
          <ListSkeleton rows={3} label={t('state.loading')} />
        ) : q.isError || !offer ? (
          <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
        ) : (
          <>
            <SegmentedControl<'month' | 'year'>
              label={t('plan.pay.periodLabel')}
              value={period}
              onChange={setPeriod}
              segments={[
                { value: 'month', label: t('plan.pay.monthly', { price: formatTaka(offer.priceMonth, locale) }) },
                { value: 'year', label: t('plan.pay.yearly', { price: formatTaka(offer.priceYear, locale) }) },
              ]}
            />
            <section className="space-y-3 rounded-card border border-line bg-surface p-4" aria-labelledby="pay-how">
              <h2 id="pay-how" className="font-heading text-md font-semibold">
                {t('plan.pay.howTitle')}
              </h2>
              <div className="flex flex-col items-start gap-2 rounded-input bg-sunken p-3 min-[400px]:flex-row min-[400px]:items-center min-[400px]:gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-ink-2">{t('plan.pay.sendTo')}</p>
                  <p className="text-xl font-semibold whitespace-nowrap tabular" data-testid="bkash-number">
                    {formatBdPhone(q.data.bkashNumber, locale)}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Copy size={18} aria-hidden />}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(q.data.bkashNumber)
                      toast.success(t('plan.pay.copied'))
                    } catch {
                      toast.error(t('share.copyFailed'))
                    }
                  }}
                >
                  {t('plan.pay.copy')}
                </Button>
              </div>
              <ol className="space-y-2">
                {[1, 2, 3, 4].map((n) => (
                  <li key={n} className="flex gap-3">
                    <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-on-primary">
                      {num(n)}
                    </span>
                    <span className="pt-0.5">{t(`plan.pay.step${n}`, { amount: formatTaka(amount, locale) })}</span>
                  </li>
                ))}
              </ol>
            </section>
            <section className="space-y-4" aria-labelledby="pay-form">
              <h2 id="pay-form" className="font-heading text-md font-semibold">
                {t('plan.pay.formTitle')}
              </h2>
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
              <p className="rounded-input bg-sunken p-3 font-semibold tabular">
                {t('plan.pay.amount', { amount: formatTaka(amount, locale) })}
              </p>
            </section>
            <StickyActionsSpacer />
            <StickyActions>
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
          </>
        )}
      </div>
    </>
  )
}
