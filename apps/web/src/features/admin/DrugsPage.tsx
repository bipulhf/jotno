import type { AdminDrug, DrugImportPreview } from '@jotno/shared/types/admin'
import { useQueryClient } from '@tanstack/react-query'
import { BadgeCheck, Plus, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { ErrorState } from '~/components/ui/ErrorState'
import { Sheet } from '~/components/ui/Sheet'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { AdminHeader } from './AdminShell'
import { DataTable } from './DataTable'
import { useAdmin } from './queries'

type Draft = Omit<AdminDrug, 'id' | 'source' | 'aliases'> & { id: string | null; aliases: string }
const blank: Draft = {
  id: null,
  brandName: '',
  genericName: '',
  strength: null,
  form: null,
  manufacturer: null,
  aliases: '',
  verified: false,
}

/** Drug database (01 §14): search, add, edit, verify, merge duplicates, CSV import with preview. */
export function DrugsPage() {
  const { t } = useI18n()
  const qc = useQueryClient()
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  useEffect(() => {
    const id = setTimeout(() => {
      setQ(text.trim())
      setPage(0)
    }, 300)
    return () => clearTimeout(id)
  }, [text])
  const list = useAdmin<{ items: AdminDrug[]; hasMore: boolean }>(`/drugs?q=${encodeURIComponent(q)}&page=${page}`)
  const [edit, setEdit] = useState<Draft | null>(null)
  const [merge, setMerge] = useState<AdminDrug[]>([])
  const [csvOpen, setCsvOpen] = useState(false)
  const [csv, setCsv] = useState('')
  const [preview, setPreview] = useState<DrugImportPreview | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] })

  const saveDrug = async () => {
    if (!edit) return
    const body = {
      brandName: edit.brandName.trim(),
      genericName: edit.genericName.trim(),
      strength: edit.strength?.trim() || null,
      form: edit.form?.trim() || null,
      manufacturer: edit.manufacturer?.trim() || null,
      aliases: edit.aliases
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
      verified: edit.verified,
    }
    try {
      if (edit.id) await api.put(`/admin/drugs/${edit.id}`, body)
      else await api.post('/admin/drugs', body)
      await refresh()
      toast.success(t('admin.saved'))
      setEdit(null)
    } catch (e) {
      toast.error(errorMessage(e, t))
    }
  }

  return (
    <>
      <AdminHeader
        title={t('admin.nav.drugs')}
        action={
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={<Upload size={18} aria-hidden />}
              onClick={() => setCsvOpen(true)}
            >
              {t('admin.drugs.import')}
            </Button>
            <Button size="sm" icon={<Plus size={18} aria-hidden />} onClick={() => setEdit(blank)}>
              {t('admin.drugs.add')}
            </Button>
          </div>
        }
      />
      <TextField label={t('admin.drugs.search')} type="search" value={text} onChange={(e) => setText(e.target.value)} />
      {merge.length === 2 ? (
        <div
          role="status"
          className="flex flex-wrap items-center gap-3 rounded-card border border-primary/40 bg-tint p-3"
        >
          <p className="min-w-0 flex-1">
            {t('admin.drugs.mergeAsk', { keep: merge[0]?.brandName ?? '', drop: merge[1]?.brandName ?? '' })}
          </p>
          <Button
            size="sm"
            onClick={async () => {
              try {
                await api.post('/admin/drugs/merge', { keepId: merge[0]?.id, dropId: merge[1]?.id })
                toast.success(t('admin.drugs.merging'))
                setMerge([])
                setTimeout(() => void refresh(), 1500)
              } catch (e) {
                toast.error(errorMessage(e, t))
              }
            }}
          >
            {t('admin.drugs.merge')}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setMerge([])}>
            {t('action.cancel')}
          </Button>
        </div>
      ) : null}
      {list.isPending ? (
        <ListSkeleton rows={5} label={t('state.loading')} />
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error, t)} onRetry={() => void list.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('admin.nav.drugs')}
            rows={list.data.items}
            rowKey={(r) => r.id}
            empty={t('admin.empty')}
            columns={[
              {
                key: 'brand',
                label: t('admin.drugs.brand'),
                cell: (r) => (
                  <span className="inline-flex items-center gap-1">
                    {r.brandName}
                    {r.strength ? ` ${r.strength}` : ''}
                    {r.verified ? (
                      <BadgeCheck size={16} aria-label={t('admin.drugs.verified')} className="text-success-ink" />
                    ) : null}
                  </span>
                ),
              },
              { key: 'generic', label: t('admin.drugs.generic'), cell: (r) => r.genericName },
              { key: 'form', label: t('admin.drugs.form'), cell: (r) => r.form ?? '—' },
              { key: 'maker', label: t('admin.drugs.maker'), cell: (r) => r.manufacturer ?? '—' },
            ]}
            actions={(r) => (
              <>
                <Button size="sm" variant="secondary" onClick={() => setEdit({ ...r, aliases: r.aliases.join(', ') })}>
                  {t('action.edit')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-pressed={merge.some((m) => m.id === r.id)}
                  onClick={() =>
                    setMerge((m) =>
                      m.some((x) => x.id === r.id) ? m.filter((x) => x.id !== r.id) : [...m, r].slice(-2),
                    )
                  }
                >
                  {merge.some((m) => m.id === r.id) ? t('admin.drugs.picked') : t('admin.drugs.pickMerge')}
                </Button>
              </>
            )}
          />
          <div className="flex justify-between">
            <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>
              {t('admin.prev')}
            </Button>
            <Button size="sm" variant="ghost" disabled={!list.data.hasMore} onClick={() => setPage(page + 1)}>
              {t('admin.next')}
            </Button>
          </div>
        </>
      )}

      <Sheet
        open={edit !== null}
        onOpenChange={(o) => !o && setEdit(null)}
        title={edit?.id ? t('admin.drugs.edit') : t('admin.drugs.add')}
        size="full"
        footer={
          <Button block disabled={!edit?.brandName.trim() || !edit?.genericName.trim()} onClick={() => void saveDrug()}>
            {t('action.save')}
          </Button>
        }
      >
        {edit ? (
          <div className="space-y-4">
            <TextField
              label={t('admin.drugs.brand')}
              value={edit.brandName}
              onChange={(e) => setEdit({ ...edit, brandName: e.target.value })}
            />
            <TextField
              label={t('admin.drugs.generic')}
              value={edit.genericName}
              onChange={(e) => setEdit({ ...edit, genericName: e.target.value })}
            />
            <TextField
              label={t('admin.drugs.strength')}
              value={edit.strength ?? ''}
              onChange={(e) => setEdit({ ...edit, strength: e.target.value })}
            />
            <TextField
              label={t('admin.drugs.form')}
              value={edit.form ?? ''}
              onChange={(e) => setEdit({ ...edit, form: e.target.value })}
            />
            <TextField
              label={t('admin.drugs.maker')}
              value={edit.manufacturer ?? ''}
              onChange={(e) => setEdit({ ...edit, manufacturer: e.target.value })}
            />
            <TextField
              label={t('admin.drugs.aliases')}
              hint={t('admin.drugs.aliasesHint')}
              value={edit.aliases}
              onChange={(e) => setEdit({ ...edit, aliases: e.target.value })}
            />
            <Checkbox
              label={t('admin.drugs.verified')}
              checked={edit.verified}
              onChange={(e) => setEdit({ ...edit, verified: e.target.checked })}
            />
          </div>
        ) : null}
      </Sheet>

      <Sheet
        open={csvOpen}
        onOpenChange={(o) => {
          setCsvOpen(o)
          if (!o) setPreview(null)
        }}
        title={t('admin.drugs.import')}
        size="full"
        footer={
          preview ? (
            <Button
              block
              disabled={!preview.valid}
              onClick={async () => {
                try {
                  const r = await api.post<{ inserted: number; skipped: number }>('/admin/drugs/import/commit', { csv })
                  toast.success(t('admin.drugs.imported', { n: r.inserted, skipped: r.skipped }))
                  setCsvOpen(false)
                  setPreview(null)
                  setCsv('')
                  await refresh()
                } catch (e) {
                  toast.error(errorMessage(e, t))
                }
              }}
            >
              {t('admin.drugs.commit', { valid: preview.valid })}
            </Button>
          ) : (
            <Button
              block
              disabled={!csv.trim()}
              onClick={async () => {
                try {
                  setPreview(await api.post<DrugImportPreview>('/admin/drugs/import/preview', { csv }))
                } catch (e) {
                  toast.error(errorMessage(e, t))
                }
              }}
            >
              {t('admin.drugs.preview')}
            </Button>
          )
        }
      >
        <div className="space-y-4">
          <p className="text-ink-2">{t('admin.drugs.csvHelp')}</p>
          <label className="block space-y-1">
            <span className="font-medium">{t('admin.drugs.csvFile')}</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="block w-full text-sm"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (f) {
                  setCsv(await f.text())
                  setPreview(null)
                }
              }}
            />
          </label>
          {preview ? (
            <div className="space-y-2" role="status">
              <p className="font-semibold">
                {t('admin.drugs.previewSummary', { valid: preview.valid, bad: preview.issues.length })}
              </p>
              {preview.issues.length ? (
                <ul className="space-y-1 rounded-card bg-high-bg p-3 text-sm text-high">
                  {preview.issues.slice(0, 50).map((i) => (
                    <li key={`${i.line}-${i.message}`}>
                      {t('admin.drugs.issue', { line: i.line, message: i.message })}
                    </li>
                  ))}
                </ul>
              ) : null}
              <ul className="text-sm text-ink-2">
                {preview.sample.map((s) => (
                  <li key={`${s.brandName}${s.strength}`}>
                    {s.brandName} {s.strength ?? ''} · {s.genericName}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </Sheet>
    </>
  )
}
