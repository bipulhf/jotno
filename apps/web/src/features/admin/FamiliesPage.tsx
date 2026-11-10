import { formatBytes, formatDate, formatNumber } from '@jotno/shared/format'
import { formatBdPhone } from '@jotno/shared/phone'
import type { AdminFamilyRow } from '@jotno/shared/types/admin'
import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { AdminHeader } from './AdminShell'
import { DataTable } from './DataTable'
import { PlanSheet, type PlanTarget } from './PlanSheet'
import { planLabel } from './plan-label'
import { useAdmin } from './queries'

/** Families (01 §14): search by family name, member name or phone. */
export function FamiliesPage() {
  const { t, locale } = useI18n()
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [planFor, setPlanFor] = useState<PlanTarget | null>(null)
  useEffect(() => {
    const id = setTimeout(() => setQ(text.trim()), 300)
    return () => clearTimeout(id)
  }, [text])
  const list = useAdmin<{ families: AdminFamilyRow[] }>(`/families?q=${encodeURIComponent(q)}`)
  return (
    <>
      <AdminHeader title={t('admin.nav.families')} />
      <TextField
        label={t('admin.families.search')}
        hint={t('admin.families.searchHint')}
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {list.isPending ? (
        <ListSkeleton rows={4} label={t('state.loading')} />
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error, t)} onRetry={() => void list.refetch()} />
      ) : (
        <DataTable
          caption={t('admin.nav.families')}
          rows={list.data.families}
          rowKey={(r) => r.id}
          empty={t('admin.empty')}
          columns={[
            {
              key: 'name',
              label: t('admin.col.family'),
              cell: (r) => (
                <Link
                  to="/admin/families/$familyId"
                  params={{ familyId: r.id }}
                  className="font-semibold text-primary underline-offset-2 hover:underline"
                >
                  {r.name}
                </Link>
              ),
            },
            {
              key: 'owner',
              label: t('admin.col.owner'),
              cell: (r) => (
                <span>
                  {r.ownerName}
                  {r.ownerPhone ? (
                    <span className="block whitespace-nowrap">{formatBdPhone(r.ownerPhone, locale)}</span>
                  ) : null}
                </span>
              ),
            },
            {
              key: 'plan',
              label: t('admin.col.plan'),
              cell: (r) =>
                `${planLabel(r.planCode, t)}${r.planExpiresAt ? ` · ${formatDate(r.planExpiresAt, locale)}` : ''}${r.disabled ? ` · ${t('admin.families.disabled')}` : ''}`,
            },
            { key: 'members', label: t('admin.col.members'), cell: (r) => formatNumber(r.members, locale) },
            { key: 'storage', label: t('admin.col.storage'), cell: (r) => formatBytes(r.storageBytes, locale) },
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
