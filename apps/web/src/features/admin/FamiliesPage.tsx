import { formatBytes, formatDate, formatNumber } from '@jotno/shared/format'
import { formatBdPhone } from '@jotno/shared/phone'
import type { AdminFamilyRow } from '@jotno/shared/types/admin'
import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AdminTableSkeleton } from '~/components/skeletons/AdminSkeletons'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { EntityAvatar, FilterChips, SearchField } from './AdminBits'
import { AdminHeader } from './AdminShell'
import { DataTable } from './DataTable'
import { Pill } from './Pill'
import { PlanSheet, type PlanTarget } from './PlanSheet'
import { planLabel } from './plan-label'
import { useAdmin } from './queries'

type Filter = 'all' | 'paid' | 'free' | 'disabled'

const matches = (r: AdminFamilyRow, f: Filter) =>
  f === 'all' || (f === 'disabled' ? r.disabled : f === 'free' ? r.planCode === 'free' : r.planCode !== 'free')

/** Families (01 §14): search by family name, member name or phone; filter the 50 shown by plan or status. */
export function FamiliesPage() {
  const { t, locale } = useI18n()
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [planFor, setPlanFor] = useState<PlanTarget | null>(null)
  useEffect(() => {
    const id = setTimeout(() => setQ(text.trim()), 300)
    return () => clearTimeout(id)
  }, [text])
  const [filter, setFilter] = useState<Filter>('all')
  const list = useAdmin<{ families: AdminFamilyRow[] }>(`/families?q=${encodeURIComponent(q)}`)
  const all = list.data?.families ?? []
  const count = (f: Filter) => all.filter((r) => matches(r, f)).length
  const rows = all.filter((r) => matches(r, filter))
  const n = (v: number) => formatNumber(v, locale)
  return (
    <>
      <AdminHeader title={t('admin.nav.families')} description={t('admin.desc.families')} />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <SearchField
          label={t('admin.families.search')}
          hint={t('admin.families.searchHint')}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="lg:w-[28rem]"
        />
        {list.data ? (
          <FilterChips
            label={t('admin.families.filter')}
            value={filter}
            onChange={setFilter}
            options={(
              [
                ['all', t('admin.families.fAll')],
                ['paid', t('admin.families.fPaid')],
                ['free', t('admin.families.fFree')],
                ['disabled', t('admin.families.fDisabled')],
              ] as const
            ).map(([value, label]) => ({ value, label, count: n(count(value)) }))}
          />
        ) : null}
      </div>
      {list.data ? (
        <p className="text-sm text-ink-2" aria-live="polite">
          {t('admin.families.count', { count: rows.length })}
        </p>
      ) : null}
      {list.isPending ? (
        <AdminTableSkeleton />
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error, t)} onRetry={() => void list.refetch()} />
      ) : (
        <DataTable
          caption={t('admin.nav.families')}
          rows={rows}
          rowKey={(r) => r.id}
          empty={t('admin.empty')}
          columns={[
            {
              key: 'name',
              label: t('admin.col.family'),
              cell: (r) => (
                <span className="flex min-w-0 items-center gap-3">
                  <EntityAvatar id={r.id} name={r.name} size={40} />
                  <Link
                    to="/admin/families/$familyId"
                    params={{ familyId: r.id }}
                    className="inline-flex min-h-11 min-w-11 items-center font-semibold text-primary underline-offset-2 hover:underline lg:-my-2"
                  >
                    {r.name}
                  </Link>
                </span>
              ),
            },
            {
              key: 'owner',
              label: t('admin.col.owner'),
              cell: (r) => (
                <span>
                  {r.ownerName}
                  {r.ownerPhone ? (
                    <span className="block text-sm whitespace-nowrap text-ink-2">
                      {formatBdPhone(r.ownerPhone, locale)}
                    </span>
                  ) : null}
                </span>
              ),
            },
            {
              key: 'plan',
              label: t('admin.col.plan'),
              cell: (r) => (
                <span className="flex flex-wrap items-center gap-1.5">
                  {r.planCode === 'free' ? planLabel(r.planCode, t) : <Pill>{planLabel(r.planCode, t)}</Pill>}
                  {r.planExpiresAt ? (
                    <span className="text-sm text-ink-2">{formatDate(r.planExpiresAt, locale)}</span>
                  ) : null}
                  {r.disabled ? <Pill tone="danger">{t('admin.families.disabled')}</Pill> : null}
                </span>
              ),
            },
            { key: 'members', label: t('admin.col.members'), align: 'end', cell: (r) => n(r.members) },
            {
              key: 'storage',
              label: t('admin.col.storage'),
              align: 'end',
              cell: (r) => formatBytes(r.storageBytes, locale),
            },
            { key: 'created', label: t('admin.col.created'), cell: (r) => formatDate(r.createdAt, locale) },
          ]}
          actions={(r) => (
            <Button
              size="sm"
              variant="secondary"
              aria-label={t('admin.planSheet.changeFor', { family: r.name })}
              onClick={() => setPlanFor(r)}
            >
              {t('admin.planSheet.change')}
            </Button>
          )}
        />
      )}
      <PlanSheet family={planFor} open={planFor !== null} onOpenChange={(o) => !o && setPlanFor(null)} />
    </>
  )
}
