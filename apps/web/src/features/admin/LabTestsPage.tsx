import { formatNumber } from '@jotno/shared/format'
import type { AdminLabTest } from '@jotno/shared/types/admin'
import { useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { AdminTableSkeleton } from '~/components/skeletons/AdminSkeletons'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { Sheet } from '~/components/ui/Sheet'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { SearchField } from './AdminBits'
import { AdminHeader } from './AdminShell'
import { DataTable } from './DataTable'
import { useAdmin } from './queries'

type Data = { tests: AdminLabTest[]; unmapped: { rawName: string; count: number }[] }

/** Lab test catalogue + "unmapped names" (01 §14): counts only, map a name to a test in one click. */
export function LabTestsPage() {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const q = useAdmin<Data>('/lab-tests')
  const [edit, setEdit] = useState<(AdminLabTest & { aliasText: string }) | null>(null)
  const [map, setMap] = useState<string | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  const [filter, setFilter] = useState('')
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] })
  const run = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn()
      await refresh()
      toast.success(done)
      return true
    } catch (e) {
      toast.error(errorMessage(e, t))
      return false
    }
  }
  const tests = (q.data?.tests ?? []).filter(
    (x) => !filter || `${x.nameEn} ${x.code} ${x.aliases.join(' ')}`.toLowerCase().includes(filter.toLowerCase()),
  )
  return (
    <>
      <AdminHeader title={t('admin.nav.labTests')} description={t('admin.desc.labTests')} />
      {q.isPending ? (
        <AdminTableSkeleton />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <section className="space-y-2" aria-labelledby="unm-h">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="unm-h" className="font-heading text-md font-semibold">
                {t('admin.lab.unmapped')}
              </h2>
              <Button
                size="sm"
                variant="ghost"
                icon={<RefreshCw size={16} aria-hidden />}
                onClick={() => void run(() => api.post('/admin/lab-tests/refresh-unmapped'), t('admin.lab.refreshing'))}
              >
                {t('admin.lab.refresh')}
              </Button>
            </div>
            <p className="text-sm text-ink-2">{t('admin.lab.unmappedHint')}</p>
            <DataTable
              caption={t('admin.lab.unmapped')}
              rows={q.data.unmapped}
              rowKey={(r) => r.rawName}
              empty={t('admin.lab.noneUnmapped')}
              columns={[
                { key: 'name', label: t('admin.lab.rawName'), cell: (r) => r.rawName },
                { key: 'count', label: t('admin.lab.seen'), cell: (r) => formatNumber(r.count, locale) },
              ]}
              actions={(r) => (
                <Button
                  size="sm"
                  onClick={() => {
                    setPick(null)
                    setMap(r.rawName)
                  }}
                >
                  {t('admin.lab.map')}
                </Button>
              )}
            />
          </section>
          <section className="space-y-2" aria-labelledby="cat-h">
            <h2 id="cat-h" className="font-heading text-md font-semibold">
              {t('admin.lab.catalog')}
            </h2>
            <SearchField
              label={t('admin.lab.filter')}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="max-w-xl"
            />
            <DataTable
              caption={t('admin.lab.catalog')}
              rows={tests}
              rowKey={(r) => r.id}
              empty={t('admin.empty')}
              columns={[
                { key: 'name', label: t('admin.col.name'), cell: (r) => `${r.nameEn} · ${r.nameBn}` },
                { key: 'code', label: t('admin.lab.code'), cell: (r) => r.code },
                { key: 'unit', label: t('admin.lab.unit'), cell: (r) => r.canonicalUnit || '-' },
                { key: 'aliases', label: t('admin.lab.aliases'), cell: (r) => r.aliases.join(', ') || '-' },
              ]}
              actions={(r) => (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setEdit({ ...r, aliasText: r.aliases.join(', ') })}
                >
                  {t('action.edit')}
                </Button>
              )}
            />
          </section>
        </>
      )}
      <Sheet
        open={map !== null}
        onOpenChange={(o) => !o && setMap(null)}
        title={t('admin.lab.mapTitle', { name: map ?? '' })}
        size="full"
        footer={
          <Button
            block
            disabled={!pick}
            onClick={async () => {
              if (
                map &&
                pick &&
                (await run(
                  () => api.post('/admin/lab-tests/map', { rawName: map, testId: pick }),
                  t('admin.lab.mapped'),
                ))
              )
                setMap(null)
            }}
          >
            {t('admin.lab.map')}
          </Button>
        }
      >
        <div role="radiogroup" aria-label={t('admin.lab.catalog')} className="space-y-1">
          {(q.data?.tests ?? []).map((x) => (
            // biome-ignore lint/a11y/useSemanticElements: a whole row is the choice (same pattern as MemberStrip)
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={pick === x.id}
              onClick={() => setPick(x.id)}
              className={cn(
                'press flex min-h-12 w-full items-center rounded-input border px-3 text-left',
                pick === x.id ? 'border-primary bg-tint font-semibold' : 'border-line',
              )}
            >
              {x.nameEn} <span className="ml-2 text-sm text-ink-2">{x.code}</span>
            </button>
          ))}
        </div>
      </Sheet>
      <Sheet
        open={edit !== null}
        onOpenChange={(o) => !o && setEdit(null)}
        title={edit?.nameEn ?? ''}
        footer={
          <Button
            block
            onClick={async () => {
              if (!edit) return
              const ok = await run(
                () =>
                  api.put(`/admin/lab-tests/${edit.id}`, {
                    nameEn: edit.nameEn,
                    nameBn: edit.nameBn,
                    aliases: edit.aliasText
                      .split(',')
                      .map((a) => a.trim())
                      .filter(Boolean),
                  }),
                t('admin.saved'),
              )
              if (ok) setEdit(null)
            }}
          >
            {t('action.save')}
          </Button>
        }
      >
        {edit ? (
          <div className="space-y-4">
            <TextField
              label={t('admin.plans.nameEn')}
              value={edit.nameEn}
              onChange={(e) => setEdit({ ...edit, nameEn: e.target.value })}
            />
            <TextField
              label={t('admin.plans.nameBn')}
              value={edit.nameBn}
              onChange={(e) => setEdit({ ...edit, nameBn: e.target.value })}
            />
            <TextField
              label={t('admin.lab.aliases')}
              hint={t('admin.drugs.aliasesHint')}
              value={edit.aliasText}
              onChange={(e) => setEdit({ ...edit, aliasText: e.target.value })}
            />
          </div>
        ) : null}
      </Sheet>
    </>
  )
}
