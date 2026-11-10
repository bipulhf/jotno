import type { AdminVaccineItem } from '@jotno/shared/types/admin'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { Sheet } from '~/components/ui/Sheet'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { AdminHeader } from './AdminShell'
import { DataTable } from './DataTable'
import { useAdmin } from './queries'

/** EPI schedule editor (01 §14): labels, due age in days, notes. */
export function VaccinesPage() {
  const { t } = useI18n()
  const qc = useQueryClient()
  const q = useAdmin<{ items: AdminVaccineItem[] }>('/vaccines')
  const [edit, setEdit] = useState<AdminVaccineItem | null>(null)
  return (
    <>
      <AdminHeader title={t('admin.nav.vaccines')} />
      <p className="text-ink-2">{t('admin.vax.hint')}</p>
      {q.isPending ? (
        <ListSkeleton rows={5} label={t('state.loading')} />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
      ) : (
        <DataTable
          caption={t('admin.nav.vaccines')}
          rows={q.data.items}
          rowKey={(r) => r.id}
          empty={t('admin.empty')}
          columns={[
            { key: 'label', label: t('admin.col.name'), cell: (r) => `${r.labelEn} · ${r.labelBn}` },
            { key: 'code', label: t('admin.vax.code'), cell: (r) => `${r.vaccineCode} #${r.doseNumber}` },
            { key: 'due', label: t('admin.vax.due'), cell: (r) => t('admin.vax.days', { n: r.dueAgeDays }) },
            { key: 'notes', label: t('admin.vax.notes'), cell: (r) => r.notes ?? '—' },
          ]}
          actions={(r) => (
            <Button size="sm" variant="secondary" onClick={() => setEdit(r)}>
              {t('action.edit')}
            </Button>
          )}
        />
      )}
      <Sheet
        open={edit !== null}
        onOpenChange={(o) => !o && setEdit(null)}
        title={edit ? `${edit.vaccineCode} #${edit.doseNumber}` : ''}
        footer={
          <Button
            block
            onClick={async () => {
              if (!edit) return
              try {
                await api.put(`/admin/vaccines/${edit.id}`, {
                  labelEn: edit.labelEn,
                  labelBn: edit.labelBn,
                  dueAgeDays: edit.dueAgeDays,
                  notes: edit.notes || null,
                })
                await qc.invalidateQueries({ queryKey: ['admin'] })
                toast.success(t('admin.saved'))
                setEdit(null)
              } catch (e) {
                toast.error(errorMessage(e, t))
              }
            }}
          >
            {t('action.save')}
          </Button>
        }
      >
        {edit ? (
          <div className="space-y-4">
            <TextField
              label={t('admin.vax.labelEn')}
              value={edit.labelEn}
              onChange={(e) => setEdit({ ...edit, labelEn: e.target.value })}
            />
            <TextField
              label={t('admin.vax.labelBn')}
              value={edit.labelBn}
              onChange={(e) => setEdit({ ...edit, labelBn: e.target.value })}
            />
            <TextField
              label={t('admin.vax.due')}
              type="number"
              inputMode="numeric"
              value={String(edit.dueAgeDays)}
              onChange={(e) => setEdit({ ...edit, dueAgeDays: Number(e.target.value || 0) })}
            />
            <TextField
              label={t('admin.vax.notes')}
              value={edit.notes ?? ''}
              onChange={(e) => setEdit({ ...edit, notes: e.target.value })}
            />
          </div>
        ) : null}
      </Sheet>
    </>
  )
}
