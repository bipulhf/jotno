import { formatBytes, formatDate, formatNumber, formatTaka } from '@jotno/shared/format'
import { formatBdPhone } from '@jotno/shared/phone'
import type { AdminFamilyDetail } from '@jotno/shared/types/admin'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { ErrorState } from '~/components/ui/ErrorState'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { AdminHeader } from './AdminShell'
import { DataTable } from './DataTable'
import { PlanSheet } from './PlanSheet'
import { planLabel } from './plan-label'
import { adminKey, useAdmin } from './queries'

/**
 * One family (01 §14): plan, expiry, members, usage, storage, payments. Actions: change plan/expiry
 * (the plan sheet), reset a login's password, disable. Nothing about records, files or chats is shown or reachable.
 */
export function FamilyDetailPage({ familyId }: { familyId: string }) {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const path = `/families/${familyId}`
  const q = useAdmin<AdminFamilyDetail>(path)
  const [planOpen, setPlanOpen] = useState(false)
  const [reset, setReset] = useState<{ userId: string; name: string } | null>(null)
  const [disable, setDisable] = useState(false)
  const save = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn()
      await qc.invalidateQueries({ queryKey: adminKey(path) })
      await qc.invalidateQueries({ queryKey: ['admin'] })
      toast.success(done)
    } catch (e) {
      toast.error(errorMessage(e, t))
    }
  }

  return (
    <>
      <Link
        to="/admin/families"
        className="press inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary"
      >
        <ArrowLeft size={18} aria-hidden />
        {t('admin.nav.families')}
      </Link>
      {q.isPending ? (
        <ListSkeleton rows={4} label={t('state.loading')} />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <AdminHeader title={q.data.name} />
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                [
                  t('admin.col.plan'),
                  `${planLabel(q.data.planCode, t)}${q.data.planExpiresAt ? ` · ${formatDate(q.data.planExpiresAt, locale)}` : ''}`,
                ],
                [t('admin.col.members'), formatNumber(q.data.members, locale)],
                [t('admin.col.storage'), formatBytes(q.data.storageBytes, locale)],
                [
                  t('admin.families.usage'),
                  t('admin.families.usageValue', { up: q.data.usage.aiUploads, q: q.data.usage.aiQuestions }),
                ],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="rounded-card border border-line bg-surface p-3">
                <dt className="text-sm text-ink-2">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          {q.data.disabled ? (
            <p role="status" className="rounded-card bg-high-bg p-3 font-medium text-high">
              {t('admin.families.isDisabled')}
            </p>
          ) : null}

          <section
            className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface p-4"
            aria-labelledby="plan-h"
          >
            <div className="min-w-0">
              <h2 id="plan-h" className="font-heading text-md font-semibold">
                {t('admin.families.planTitle')}
              </h2>
              <p className="text-ink-2">
                {q.data.planExpiresAt && q.data.planCode !== 'free'
                  ? t('admin.planSheet.nowUntil', {
                      plan: planLabel(q.data.planCode, t),
                      date: formatDate(q.data.planExpiresAt, locale),
                    })
                  : t('admin.planSheet.now', { plan: planLabel(q.data.planCode, t) })}
              </p>
            </div>
            <Button onClick={() => setPlanOpen(true)}>{t('admin.planSheet.change')}</Button>
          </section>

          <section className="space-y-2" aria-labelledby="mem-h">
            <h2 id="mem-h" className="font-heading text-md font-semibold">
              {t('admin.col.members')}
            </h2>
            <DataTable
              caption={t('admin.col.members')}
              rows={q.data.memberList}
              rowKey={(r) => r.id}
              empty={t('admin.empty')}
              columns={[
                { key: 'name', label: t('admin.col.name'), cell: (r) => r.name },
                { key: 'role', label: t('admin.col.role'), cell: (r) => t(`family.role.${r.role}`) },
                {
                  key: 'phone',
                  label: t('admin.col.phone'),
                  cell: (r) =>
                    r.phone ? <span className="whitespace-nowrap">{formatBdPhone(r.phone, locale)}</span> : '—',
                },
              ]}
              actions={(r) =>
                r.userId ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setReset({ userId: r.userId as string, name: r.name })}
                  >
                    {t('admin.families.resetPassword')}
                  </Button>
                ) : null
              }
            />
          </section>

          <section className="space-y-2" aria-labelledby="pay-h">
            <h2 id="pay-h" className="font-heading text-md font-semibold">
              {t('plan.history')}
            </h2>
            <DataTable
              caption={t('plan.history')}
              rows={q.data.payments}
              rowKey={(r) => r.id}
              empty={t('admin.empty')}
              columns={[
                { key: 'trx', label: 'TrxID', cell: (r) => <span className="tabular">{r.trxId}</span> },
                { key: 'amount', label: t('admin.col.amount'), cell: (r) => formatTaka(r.amountBdt, locale) },
                { key: 'status', label: t('admin.col.status'), cell: (r) => t(`plan.status.${r.status}`) },
                { key: 'date', label: t('admin.col.created'), cell: (r) => formatDate(r.createdAt, locale) },
              ]}
            />
          </section>

          <Button variant={q.data.disabled ? 'secondary' : 'destructiveOutline'} onClick={() => setDisable(true)}>
            {q.data.disabled ? t('admin.families.enable') : t('admin.families.disable')}
          </Button>

          <PlanSheet family={q.data} open={planOpen} onOpenChange={setPlanOpen} />
          <ConfirmSheet
            open={reset !== null}
            onOpenChange={(o) => !o && setReset(null)}
            title={t('admin.families.resetTitle', { name: reset?.name ?? '' })}
            body={t('admin.families.resetBody')}
            confirmLabel={t('admin.families.resetPassword')}
            onConfirm={async () => {
              if (!reset) return
              await save(
                () => api.post(`/admin${path}/users/${reset.userId}/reset-password`),
                t('admin.families.resetDone'),
              )
              setReset(null)
            }}
          />
          <ConfirmSheet
            open={disable}
            onOpenChange={setDisable}
            title={q.data.disabled ? t('admin.families.enable') : t('admin.families.disableTitle')}
            body={q.data.disabled ? t('admin.families.enableBody') : t('admin.families.disableBody')}
            confirmLabel={q.data.disabled ? t('admin.families.enable') : t('admin.families.disable')}
            destructive={!q.data.disabled}
            onConfirm={async () => {
              await save(() => api.put(`/admin${path}/disabled`, { disabled: !q.data.disabled }), t('admin.saved'))
              setDisable(false)
            }}
          />
        </>
      )}
    </>
  )
}
