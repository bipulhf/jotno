import { formatBytes, formatDate, formatTaka } from '@jotno/shared/format'
import type { PaymentDto } from '@jotno/shared/types/billing'
import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { Check, Clock, Crown } from 'lucide-react'
import { AppBar } from '~/components/ui/AppBar'
import { buttonClass } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { ListSkeleton } from '~/components/ui/Skeleton'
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
  return (
    <>
      <AppBar
        title={t('plan.title')}
        onBack={() => (router.history.length > 1 ? router.history.back() : void navigate({ to: '/app/settings' }))}
      />
      <div className="mx-auto max-w-[720px] space-y-5 px-4 py-4">
        {q.isPending ? (
          <ListSkeleton rows={3} label={t('state.loading')} />
        ) : q.isError ? (
          <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
        ) : (
          <>
            <section className="space-y-4 rounded-card border border-line bg-surface p-4" aria-labelledby="plan-now">
              <div className="flex items-center gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-tint text-primary">
                  <Crown size={22} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 id="plan-now" className="font-heading text-lg font-semibold">
                    {name(q.data.plan)}
                  </h2>
                  <p className="text-sm text-ink-2">
                    {q.data.expiresAt
                      ? t(q.data.inGrace ? 'plan.ended' : 'plan.until', {
                          date: formatDate(q.data.expiresAt, locale),
                        })
                      : t('plan.freeForever')}
                  </p>
                </div>
              </div>
              {q.data.inGrace ? (
                <p role="status" className="rounded-input bg-amber-bg p-3 text-sm font-medium text-amber">
                  {t('plan.graceNote', { n: q.data.graceDays })}
                </p>
              ) : null}
              <UsageMeters usage={q.data.usage} />
              {q.data.usage.members > q.data.usage.membersLimit ? (
                <p role="status" className="rounded-input bg-high-bg p-3 text-sm font-medium text-high">
                  {t('plan.overMembers')}
                </p>
              ) : null}
            </section>

            {q.data.pending ? (
              <section
                role="status"
                className="flex gap-3 rounded-card border border-amber/40 bg-amber-bg p-4 text-ink"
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

            {q.data.offers.map((o) => (
              <section key={o.code} className="space-y-3 rounded-card border-2 border-primary/40 bg-surface p-4">
                <h2 className="font-heading text-lg font-semibold">{name(o)}</h2>
                <ul className="space-y-1.5">
                  {[
                    t('plan.offer.members', { n: o.limits.members }),
                    t('plan.offer.reads', { n: o.limits.ai_uploads_month }),
                    t('plan.offer.questions', { n: o.limits.ai_questions_month }),
                    t('plan.offer.storage', { size: formatBytes(o.limits.storage_mb * 1024 * 1024, locale) }),
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <Check size={18} aria-hidden className="mt-0.5 shrink-0 text-success-ink" />
                      {line}
                    </li>
                  ))}
                </ul>
                <p className="font-semibold tabular">
                  {t('plan.prices', {
                    month: formatTaka(o.priceMonth, locale),
                    year: formatTaka(o.priceYear, locale),
                  })}
                </p>
                {q.data.canPay && !q.data.pending ? (
                  <Link
                    to="/app/settings/plan/pay"
                    search={{ plan: o.code }}
                    className={buttonClass('primary', 'md', true)}
                  >
                    {q.data.plan.code === o.code ? t('plan.renew') : t('plan.upgrade')}
                  </Link>
                ) : !q.data.canPay ? (
                  <p className="text-sm text-ink-2">{t('plan.askAdmin')}</p>
                ) : null}
              </section>
            ))}

            {q.data.history.length ? (
              <section className="space-y-2" aria-labelledby="pay-hist">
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
          </>
        )}
      </div>
    </>
  )
}
