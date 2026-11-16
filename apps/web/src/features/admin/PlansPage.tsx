import { quotaPeriod } from '@jotno/shared/plan-limits'
import type { AdminPlan, AdminSettings } from '@jotno/shared/types/admin'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { AdminTableSkeleton } from '~/components/skeletons/AdminSkeletons'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { ErrorState } from '~/components/ui/ErrorState'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { AdminHeader } from './AdminShell'
import { useAdmin } from './queries'

const LIMITS = ['members', 'ai_uploads_month', 'ai_questions_month', 'storage_mb'] as const

function PlanCard({ plan, onSaved }: { plan: AdminPlan; onSaved: () => Promise<void> }) {
  const { t, locale } = useI18n()
  const [p, setP] = useState(plan)
  const [busy, setBusy] = useState(false)
  useEffect(() => setP(plan), [plan])
  const num = (v: string) => (v === '' ? 0 : Number(v))
  return (
    <section className="space-y-3 rounded-card border border-line bg-surface p-4 shadow-soft" aria-label={plan.code}>
      <h2 className="font-heading text-md font-semibold">{locale === 'bn' ? plan.nameBn : plan.nameEn}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label={t('admin.plans.nameEn')}
          value={p.nameEn}
          onChange={(e) => setP({ ...p, nameEn: e.target.value })}
        />
        <TextField
          label={t('admin.plans.nameBn')}
          value={p.nameBn}
          onChange={(e) => setP({ ...p, nameBn: e.target.value })}
        />
        {LIMITS.map((k) => (
          <TextField
            key={k}
            label={t(`admin.plans.limit.${k}`)}
            type="number"
            inputMode="numeric"
            value={String(p.limits[k])}
            onChange={(e) => setP({ ...p, limits: { ...p.limits, [k]: num(e.target.value) } })}
          />
        ))}
        <TextField
          label={t('admin.plans.priceMonth')}
          type="number"
          inputMode="decimal"
          value={String(p.priceMonth)}
          onChange={(e) => setP({ ...p, priceMonth: num(e.target.value) })}
        />
        <TextField
          label={t('admin.plans.priceYear')}
          type="number"
          inputMode="decimal"
          value={String(p.priceYear)}
          onChange={(e) => setP({ ...p, priceYear: num(e.target.value) })}
        />
      </div>
      <div className="space-y-1.5">
        <p id={`period-${plan.code}`} className="text-sm font-medium text-ink">
          {t('admin.plans.period.label')}
        </p>
        <SegmentedControl
          label={t('admin.plans.period.label')}
          value={quotaPeriod(p.limits)}
          onChange={(v) => setP({ ...p, limits: { ...p.limits, quota_period: v } })}
          segments={[
            { value: 'month', label: t('admin.plans.period.month') },
            { value: 'lifetime', label: t('admin.plans.period.lifetime') },
          ]}
        />
        <p className="text-sm text-ink-2">{t(`admin.plans.period.${quotaPeriod(p.limits)}Hint`)}</p>
      </div>
      {plan.code !== 'free' ? (
        <Checkbox
          label={t('admin.plans.active')}
          checked={p.active}
          onChange={(e) => setP({ ...p, active: e.target.checked })}
        />
      ) : null}
      <Button
        loading={busy}
        onClick={async () => {
          setBusy(true)
          try {
            const { code, ...body } = p
            await api.put(`/admin/plans/${code}`, body)
            await onSaved()
            toast.success(t('admin.saved'))
          } catch (e) {
            toast.error(errorMessage(e, t))
          } finally {
            setBusy(false)
          }
        }}
      >
        {t('action.save')}
      </Button>
    </section>
  )
}

/** Plans & pricing (01 §14): limits, prices, bKash number, grace days, support contact. */
export function PlansPage() {
  const { t } = useI18n()
  const qc = useQueryClient()
  const q = useAdmin<{ plans: AdminPlan[]; settings: AdminSettings }>('/plans')
  const [s, setS] = useState<AdminSettings | null>(null)
  const [err, setErr] = useState<string | undefined>()
  useEffect(() => {
    if (q.data) setS(q.data.settings)
  }, [q.data])
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] })
  return (
    <>
      <AdminHeader title={t('admin.nav.plans')} description={t('admin.desc.plans')} />
      {q.isPending || !s || !q.data ? (
        q.isError ? (
          <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
        ) : (
          <AdminTableSkeleton rows={3} cols={4} />
        )
      ) : (
        <>
          <section
            className="space-y-3 rounded-card border border-line bg-surface p-4 shadow-soft"
            aria-labelledby="set-h"
          >
            <h2 id="set-h" className="font-heading text-md font-semibold">
              {t('admin.plans.settings')}
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <TextField
                label={t('admin.plans.bkash')}
                inputMode="tel"
                value={s.bkashNumber}
                error={err}
                onChange={(e) => setS({ ...s, bkashNumber: e.target.value })}
              />
              <TextField
                label={t('admin.plans.grace')}
                type="number"
                inputMode="numeric"
                value={String(s.graceDays)}
                onChange={(e) => setS({ ...s, graceDays: Number(e.target.value || 0) })}
              />
              <TextField
                label={t('admin.plans.support')}
                value={s.supportContact}
                onChange={(e) => setS({ ...s, supportContact: e.target.value })}
              />
            </div>
            <Button
              onClick={async () => {
                setErr(undefined)
                try {
                  await api.put('/admin/settings', s)
                  await refresh()
                  toast.success(t('admin.saved'))
                } catch (e) {
                  setErr(t('admin.plans.bkashInvalid'))
                  toast.error(errorMessage(e, t))
                }
              }}
            >
              {t('action.save')}
            </Button>
          </section>
          <div className="grid items-start gap-4 xl:grid-cols-2">
            {q.data.plans.map((p) => (
              <PlanCard key={p.code} plan={p} onSaved={refresh} />
            ))}
          </div>
        </>
      )}
    </>
  )
}
