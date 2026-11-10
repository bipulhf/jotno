import { addMonths, toLocalDate } from '@jotno/shared/dates'
import { formatDate } from '@jotno/shared/format'
import type { AdminFamilyPlanInput } from '@jotno/shared/schemas/admin'
import type { AdminPlan, AdminSettings } from '@jotno/shared/types/admin'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { ChipGroup } from '~/components/ui/ChipGroup'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { Sheet } from '~/components/ui/Sheet'
import { Skeleton } from '~/components/ui/Skeleton'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { planLabel } from './plan-label'
import { useAdmin } from './queries'

export type PlanTarget = { id: string; name: string; planCode: string; planExpiresAt: string | null }

type Length = 'm1' | 'm3' | 'm6' | 'm12' | 'custom' | 'none'
const MONTHS: Partial<Record<Length, number>> = { m1: 1, m3: 3, m6: 6, m12: 12 }

/** End of the chosen Dhaka day, as the API expects (same as the family page always sent). */
const endOfDay = (date: string) => `${date}T23:59:00+06:00`

/**
 * Change a family's plan (admin): pick the plan, then how long — 1/3/6/12 months, a date, or no end.
 * Presets extend from the current end date when the family is renewing the same paid plan, else from
 * today. The sheet says in one sentence what will happen before the admin applies it.
 */
export function PlanSheet({
  family: target,
  open,
  onOpenChange,
}: {
  family: PlanTarget | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  // keep showing the family while the sheet animates closed (callers clear their state on close)
  const last = useRef<PlanTarget | null>(null)
  if (target) last.current = target
  const family = target ?? last.current
  const plans = useAdmin<{ plans: AdminPlan[]; settings: AdminSettings }>('/plans', { enabled: open })
  const [plan, setPlan] = useState('plus')
  const [length, setLength] = useState<Length>('m1')
  const [custom, setCustom] = useState('')
  const [busy, setBusy] = useState(false)
  const [showErrors, setShowErrors] = useState(false)

  // reset the form each time the sheet opens for a family (not when a background refetch hands over a new object)
  // biome-ignore lint/correctness/useExhaustiveDependencies: opening / switching family is the trigger
  useEffect(() => {
    if (!open || !family) return
    setPlan(family.planCode === 'free' ? 'plus' : family.planCode)
    setLength('m1')
    setCustom(family.planExpiresAt ? toLocalDate(new Date(family.planExpiresAt)) : '')
    setShowErrors(false)
  }, [open, family?.id])

  const today = toLocalDate(new Date())
  const currentEnd = family?.planExpiresAt ? toLocalDate(new Date(family.planExpiresAt)) : null
  const renewing = family !== null && plan === family.planCode && currentEnd !== null && currentEnd > today
  const base = renewing && currentEnd ? currentEnd : today
  const months = MONTHS[length]
  const until = plan === 'free' ? null : months ? addMonths(base, months) : length === 'custom' ? custom || null : null
  const dateError =
    plan !== 'free' && length === 'custom'
      ? !custom
        ? t('admin.planSheet.pickDate')
        : custom <= today
          ? t('admin.planSheet.datePast')
          : undefined
      : undefined

  const options = (plans.data?.plans ?? []).filter((p) => p.active || p.code === family?.planCode)
  const nameOf = (code: string) => {
    const p = plans.data?.plans.find((x) => x.code === code)
    return p ? (locale === 'bn' ? p.nameBn : p.nameEn) : planLabel(code, t)
  }
  const shortName = (code: string) => planLabel(code, t)
  const famName = family?.name ?? ''
  const summary =
    plan === 'free'
      ? t('admin.planSheet.summaryFree', { family: famName })
      : until
        ? t('admin.planSheet.summaryUntil', { family: famName, plan: nameOf(plan), date: formatDate(until, locale) })
        : t('admin.planSheet.summaryNoEnd', { family: famName, plan: nameOf(plan) })

  const apply = async () => {
    if (!family) return
    if (dateError) {
      setShowErrors(true)
      return
    }
    const body: AdminFamilyPlanInput = { planCode: plan, expiresAt: until ? endOfDay(until) : null }
    setBusy(true)
    try {
      await api.put(`/admin/families/${family.id}/plan`, body)
      await qc.invalidateQueries({ queryKey: ['admin'] })
      toast.success(t('admin.planSheet.saved'))
      onOpenChange(false)
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('admin.planSheet.title', { family: famName })}
      description={
        family
          ? family.planExpiresAt && family.planCode !== 'free'
            ? t('admin.planSheet.nowUntil', {
                plan: shortName(family.planCode),
                date: formatDate(family.planExpiresAt, locale),
              })
            : t('admin.planSheet.now', { plan: shortName(family.planCode) })
          : undefined
      }
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" block onClick={() => onOpenChange(false)} disabled={busy}>
            {t('action.cancel')}
          </Button>
          <Button block loading={busy} disabled={!plans.data} onClick={() => void apply()}>
            {t('admin.planSheet.save')}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {plans.isPending ? (
          <Skeleton className="h-12 w-full" />
        ) : (
          <SegmentedControl<string>
            label={t('admin.col.plan')}
            value={plan}
            onChange={setPlan}
            segments={options.map((p) => ({ value: p.code, label: locale === 'bn' ? p.nameBn : p.nameEn }))}
          />
        )}
        {plan !== 'free' ? (
          <>
            <ChipGroup<Length>
              label={t('admin.planSheet.length')}
              value={length}
              allowDeselect={false}
              onChange={(v) => v && setLength(v)}
              options={[
                { value: 'm1', label: t('admin.planSheet.m1') },
                { value: 'm3', label: t('admin.planSheet.m3') },
                { value: 'm6', label: t('admin.planSheet.m6') },
                { value: 'm12', label: t('admin.planSheet.m12') },
                { value: 'custom', label: t('admin.planSheet.custom') },
                { value: 'none', label: t('admin.planSheet.noEnd') },
              ]}
            />
            {months ? (
              <p className="text-sm text-ink-2">
                {renewing ? t('admin.planSheet.fromExpiry') : t('admin.planSheet.fromToday')}
              </p>
            ) : null}
            {length === 'custom' ? (
              <TextField
                label={t('admin.families.until')}
                type="date"
                min={today}
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                error={showErrors ? dateError : undefined}
              />
            ) : null}
          </>
        ) : null}
        <p role="status" className="rounded-card border border-tint-line bg-tint p-3 font-medium text-ink">
          {summary}
        </p>
      </div>
    </Sheet>
  )
}
