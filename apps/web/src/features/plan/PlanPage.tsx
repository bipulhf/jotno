import { formatBytes, formatDate, formatTaka } from '@jotno/shared/format'
import { quotaPeriod } from '@jotno/shared/plan-limits'
import type { PaymentDto } from '@jotno/shared/types/billing'
import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { Check, Clock, Crown, Sparkles } from 'lucide-react'
import { PlanSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { buttonClass } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { PageContainer } from '~/components/ui/PageContainer'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { usePlan } from './queries'
import { UsageMeters } from './UsageMeters'

const STATUS_TONE: Record<PaymentDto['status'], string> = {
  pending: 'bg-amber-bg text-amber',
  approved: 'bg-success-bg text-success-ink',
  rejected: 'bg-high-bg text-high',
}

/** Settings → Plan (01 §12, 02 §6.15): plan, usage meters, upgrade, payment status and history. */
export function PlanPage() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const q = usePlan()
  const name = (p: { nameBn: string; nameEn: string }) => (locale === 'bn' ? p.nameBn : p.nameEn)
  const paid = q.data ? q.data.plan.code !== 'free' : false
  return (
    <>
      <AppBar
        title={t('plan.title')}
        onBack={() => (router.history.length > 1 ? router.history.back() : void navigate({ to: '/app/settings' }))}
      />
      <PageContainer size="wide" className="py-5">
        {q.isPending ? (
          <PlanSkeleton />
        ) : q.isError ? (
          <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
            <section
              aria-labelledby="plan-now"
              className={cn(
                'animate-enter relative overflow-hidden rounded-panel p-6 md:p-8 lg:col-start-1',
                paid ? 'bg-primary text-on-primary' : 'bg-lilac text-on-accent',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'absolute -top-20 -right-16 size-56 rounded-full',
                  paid ? 'bg-on-primary/10' : 'bg-sun/80',
                )}
              />
              <span
                aria-hidden
                className={cn(
                  'absolute -right-6 -bottom-24 size-40 rounded-full',
                  paid ? 'bg-lilac/25' : 'bg-peach/70',
                )}
              />
              <div className="relative space-y-4">
                <span
                  className={cn(
                    'inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-sm font-semibold',
                    paid ? 'bg-on-primary/15' : 'bg-surface/80 text-ink',
                  )}
                >
                  <Crown size={16} aria-hidden />
                  {t('plan.current')}
                </span>
                <div className="space-y-1">
                  <h2
                    id="plan-now"
                    className="font-heading text-3xl font-semibold tracking-tight text-inherit md:text-[2.5rem]"
                  >
                    {name(q.data.plan)}
                  </h2>
                  <p className={paid ? 'text-on-primary/75' : 'text-on-accent/80'}>
                    {q.data.expiresAt
                      ? t(q.data.inGrace ? 'plan.ended' : 'plan.until', {
                          date: formatDate(q.data.expiresAt, locale),
                        })
                      : paid
                        ? t('plan.noEnd')
                        : t('plan.freeForever')}
                  </p>
                </div>
              </div>
            </section>

            {q.data.inGrace ? (
              <p role="status" className="rounded-card bg-amber-bg p-4 font-medium text-amber lg:col-start-1">
                {t('plan.graceNote', { n: q.data.graceDays })}
              </p>
            ) : null}
            {q.data.usage.members > q.data.usage.membersLimit ? (
              <p role="status" className="rounded-card bg-high-bg p-4 font-medium text-high lg:col-start-1">
                {t('plan.overMembers')}
              </p>
            ) : null}
            {q.data.pending ? (
              <section
                role="status"
                className="flex gap-3 rounded-card border border-amber/40 bg-amber-bg p-4 text-ink lg:col-start-1"
              >
                <Clock size={22} aria-hidden className="mt-0.5 shrink-0 text-amber" />
                <div className="min-w-0">
                  <p className="font-semibold">{t('plan.pendingTitle')}</p>
                  <p className="text-sm text-ink-2">
                    {t('plan.pendingBodyFull', {
                      trx: q.data.pending.trxId,
                      amount: formatTaka(q.data.pending.amountBdt, locale),
                    })}
                  </p>
                </div>
              </section>
            ) : null}

            {q.data.offers.length ? (
              <div className="space-y-4 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-6 lg:row-start-1">
                {q.data.offers.map((o) => {
                  const save = o.priceMonth * 12 - o.priceYear
                  const mine = q.data.plan.code === o.code
                  // a plan with no end date has nothing to extend
                  const canBuy = q.data.canPay && !q.data.pending && !(mine && !q.data.expiresAt)
                  return (
                    <section
                      key={o.code}
                      className={cn(
                        'animate-enter relative overflow-hidden rounded-panel bg-surface p-6',
                        mine ? 'border border-line' : 'border-2 border-primary shadow-float',
                      )}
                    >
                      {mine ? (
                        <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-lime px-3 text-sm font-semibold text-on-accent">
                          <Check size={15} aria-hidden />
                          {t('plan.included')}
                        </span>
                      ) : (
                        <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-sun px-3 text-sm font-semibold text-on-accent">
                          <Sparkles size={15} aria-hidden />
                          {t('plan.best')}
                        </span>
                      )}
                      <h2 className="mt-4 font-heading text-2xl font-semibold">{name(o)}</h2>
                      {canBuy || !mine ? (
                        <>
                          <p className="mt-2 flex items-baseline gap-1">
                            <span className="font-heading text-[2.75rem] leading-none font-bold tracking-tight tabular">
                              {formatTaka(o.priceMonth, locale)}
                            </span>
                            <span className="text-ink-2">{t('plan.perMonth')}</span>
                          </p>
                          <p className="mt-1 text-sm text-ink-2">
                            {t('plan.orYear', { price: formatTaka(o.priceYear, locale) })}
                          </p>
                        </>
                      ) : null}
                      {save > 0 && canBuy ? (
                        <p className="mt-3 inline-flex rounded-full bg-lime px-3 py-1 text-sm font-semibold text-on-accent">
                          {t('plan.saveYear', { amount: formatTaka(save, locale) })}
                        </p>
                      ) : null}
                      <ul className="mt-5 space-y-2.5 border-t border-line pt-5">
                        {[
                          t('plan.offer.members', { n: o.limits.members }),
                          t(quotaPeriod(o.limits) === 'lifetime' ? 'plan.offer.readsLifetime' : 'plan.offer.reads', {
                            n: o.limits.ai_uploads_month,
                          }),
                          t(
                            quotaPeriod(o.limits) === 'lifetime'
                              ? 'plan.offer.questionsLifetime'
                              : 'plan.offer.questions',
                            { n: o.limits.ai_questions_month },
                          ),
                          t('plan.offer.storage', { size: formatBytes(o.limits.storage_mb * 1024 * 1024, locale) }),
                        ].map((line) => (
                          <li key={line} className="flex items-start gap-2.5">
                            <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                              <Check size={13} strokeWidth={3} aria-hidden />
                            </span>
                            {line}
                          </li>
                        ))}
                      </ul>
                      <div className="mt-6">
                        {canBuy ? (
                          <Link
                            to="/app/settings/plan/pay"
                            search={{ plan: o.code }}
                            className={buttonClass('primary', 'md', true)}
                          >
                            {q.data.plan.code === o.code ? t('plan.renew') : t('plan.upgrade')}
                          </Link>
                        ) : !q.data.canPay && !mine ? (
                          <p className="text-sm text-ink-2">{t('plan.askAdmin')}</p>
                        ) : null}
                      </div>
                    </section>
                  )
                })}
              </div>
            ) : null}

            <section aria-labelledby="plan-usage" className="space-y-3 lg:col-start-1">
              <h2 id="plan-usage" className="px-1 font-heading text-md font-semibold text-ink-2">
                {t('plan.usageTitle')}
              </h2>
              <div className="rounded-panel border border-line bg-surface p-4 md:p-5">
                <UsageMeters usage={q.data.usage} />
              </div>
            </section>

            {q.data.history.length ? (
              <section className="space-y-2 lg:col-start-1" aria-labelledby="pay-hist">
                <h2 id="pay-hist" className="px-1 font-heading text-md font-semibold text-ink-2">
                  {t('plan.history')}
                </h2>
                <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
                  {q.data.history.map((p) => (
                    <li key={p.id} className="space-y-1 px-4 py-3">
                      <div className="flex items-start gap-2">
                        <span className="min-w-0 flex-1 font-semibold tabular">
                          {formatTaka(p.amountBdt, locale)} · {t(`plan.period.${p.period}`)}
                        </span>
                        <span
                          className={cn(
                            'shrink-0 rounded-full px-2.5 py-0.5 text-sm font-semibold',
                            STATUS_TONE[p.status],
                          )}
                        >
                          {t(`plan.status.${p.status}`)}
                        </span>
                      </div>
                      <p className="text-sm text-ink-2">
                        {[`TrxID ${p.trxId}`, formatDate(p.createdAt, locale)].join(' · ')}
                      </p>
                      {p.status === 'rejected' && p.adminNote ? (
                        <p className="text-sm text-high">{t('plan.rejectedWhy', { reason: p.adminNote })}</p>
                      ) : null}
                      {p.status === 'approved' && p.activeUntil ? (
                        <p className="text-sm text-ink-2">
                          {t('plan.until', { date: formatDate(p.activeUntil, locale) })}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )}
      </PageContainer>
    </>
  )
}
