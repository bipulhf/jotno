import { formatBytes, formatNumber } from '@jotno/shared/format'
import type { DrugImportPreview } from '@jotno/shared/types/admin'
import { CircleAlert, CircleCheck, Download, FileSpreadsheet, Upload } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { Sheet } from '~/components/ui/Sheet'
import { Spinner } from '~/components/ui/Spinner'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'

const REQUIRED = ['brand_name', 'generic_name']
const OPTIONAL = ['strength', 'form', 'manufacturer', 'aliases', 'verified', 'source']
const SAMPLE_CSV =
  'brand_name,generic_name,strength,form,manufacturer,aliases,verified,source\n' +
  'Napa,Paracetamol,500 mg,tablet,Beximco Pharmaceuticals Ltd,নাপা|napa 500,true,admin\n'

/** Add medicines from a CSV: choose or drop the file, see what will be added, then add the valid rows. */
export function DrugImportSheet({
  open,
  onOpenChange,
  onImported,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImported: () => Promise<void>
}) {
  const { t, locale } = useI18n()
  const inputId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<{ name: string; size: number; text: string } | null>(null)
  const [preview, setPreview] = useState<DrugImportPreview | null>(null)
  const [checking, setChecking] = useState(false)
  const [adding, setAdding] = useState(false)
  const [dragging, setDragging] = useState(false)

  const reset = () => {
    setFile(null)
    setPreview(null)
    if (input.current) input.current.value = ''
  }

  // a chosen file is checked straight away: no separate preview step
  const take = async (f: File | undefined) => {
    if (!f) return
    if (!/\.csv$/i.test(f.name) && f.type !== 'text/csv') {
      toast.error(t('admin.drugs.notCsv'))
      return
    }
    const text = await f.text()
    setFile({ name: f.name, size: f.size, text })
    setPreview(null)
    setChecking(true)
    try {
      setPreview(await api.post<DrugImportPreview>('/admin/drugs/import/preview', { csv: text }))
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setChecking(false)
    }
  }

  const add = async () => {
    if (!file) return
    setAdding(true)
    try {
      const r = await api.post<{ inserted: number; skipped: number }>('/admin/drugs/import/commit', { csv: file.text })
      toast.success(t('admin.drugs.imported', { n: r.inserted, skipped: r.skipped }))
      reset()
      onOpenChange(false)
      await onImported()
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setAdding(false)
    }
  }

  const downloadSample = () => {
    const url = URL.createObjectURL(new Blob([`﻿${SAMPLE_CSV}`], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'jotno-medicines-sample.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o)
        if (!o) reset()
      }}
      title={t('admin.drugs.import')}
      description={t('admin.drugs.importIntro')}
      size="full"
      footer={
        <Button
          block
          disabled={!preview?.valid || checking}
          loading={adding}
          loadingLabel={t('action.saving')}
          onClick={() => void add()}
        >
          {t('admin.drugs.commit', { valid: preview?.valid ?? 0 })}
        </Button>
      }
    >
      <div className="space-y-5">
        <label
          htmlFor={inputId}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            void take(e.dataTransfer.files[0])
          }}
          className={cn(
            'flex cursor-pointer flex-col items-center gap-3 rounded-panel border-2 border-dashed p-6 text-center transition-colors',
            dragging ? 'border-primary bg-tint' : 'border-line-strong/60 bg-sunken hover:border-primary',
          )}
        >
          {file ? (
            <>
              <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-lime text-on-accent">
                <FileSpreadsheet size={24} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold break-all text-ink">{file.name}</span>
                <span className="block text-sm text-ink-2">{formatBytes(file.size, locale)}</span>
              </span>
              <span className="text-sm font-semibold text-primary underline">{t('admin.drugs.changeFile')}</span>
            </>
          ) : (
            <>
              <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-lilac text-on-accent">
                <Upload size={24} aria-hidden />
              </span>
              <span className="font-semibold text-ink">{t('admin.drugs.drop')}</span>
              <span className="text-sm text-ink-2">{t('admin.drugs.csvOnly')}</span>
            </>
          )}
          <span className="sr-only">{t('admin.drugs.csvFile')}</span>
        </label>
        <input
          ref={input}
          id={inputId}
          type="file"
          accept=".csv,text/csv"
          aria-label={t('admin.drugs.csvFile')}
          className="sr-only"
          onChange={(e) => void take(e.target.files?.[0])}
        />

        {checking ? (
          <p className="flex items-center gap-2 text-ink-2" role="status">
            <Spinner />
            {t('admin.drugs.checking')}
          </p>
        ) : null}

        {preview ? (
          <section className="space-y-4" aria-live="polite">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-card bg-success-bg p-4 text-success-ink">
                <CircleCheck size={20} aria-hidden />
                <p className="mt-2 font-heading text-2xl font-bold tabular">{formatNumber(preview.valid, locale)}</p>
                <p className="text-sm font-medium">{t('admin.drugs.ready')}</p>
              </div>
              <div
                className={cn(
                  'rounded-card p-4',
                  preview.issues.length ? 'bg-high-bg text-high' : 'bg-sunken text-ink-2',
                )}
              >
                <CircleAlert size={20} aria-hidden />
                <p className="mt-2 font-heading text-2xl font-bold tabular">
                  {formatNumber(preview.issues.length, locale)}
                </p>
                <p className="text-sm font-medium">{t('admin.drugs.problems')}</p>
              </div>
            </div>

            {preview.sample.length ? (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-ink-2">{t('admin.drugs.firstRows')}</h3>
                <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
                  {preview.sample.map((s) => (
                    <li key={`${s.brandName}${s.strength}`} className="flex items-baseline gap-2 px-3 py-2.5">
                      <span className="font-medium text-ink">{s.brandName}</span>
                      {s.strength ? <span className="text-sm text-ink-2">{s.strength}</span> : null}
                      <span className="ml-auto truncate text-sm text-ink-2">{s.genericName}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {preview.issues.length ? (
              <details className="rounded-card border border-high/30 bg-surface" open={preview.issues.length <= 5}>
                <summary className="min-h-11 cursor-pointer px-3 py-2.5 font-semibold text-high">
                  {t('admin.drugs.problemRows')}
                </summary>
                <ul className="space-y-1 px-3 pb-3 text-sm text-high">
                  {preview.issues.slice(0, 50).map((i) => (
                    <li key={`${i.line}-${i.message}`}>
                      {t('admin.drugs.issue', { line: i.line, message: i.message })}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </section>
        ) : null}

        <section className="space-y-2 rounded-card border border-line bg-surface p-4">
          <h3 className="text-sm font-semibold text-ink">{t('admin.drugs.columns')}</h3>
          <div className="flex flex-wrap gap-1.5">
            {REQUIRED.map((c) => (
              <code key={c} className="rounded-full bg-primary px-2.5 py-1 text-xs text-on-primary">
                {c}
              </code>
            ))}
            {OPTIONAL.map((c) => (
              <code key={c} className="rounded-full bg-sunken px-2.5 py-1 text-xs text-ink-2">
                {c}
              </code>
            ))}
          </div>
          <p className="text-sm text-ink-2">{t('admin.drugs.columnsHint')}</p>
          <Button variant="ghost" size="sm" icon={<Download size={16} aria-hidden />} onClick={downloadSample}>
            {t('admin.drugs.sampleCsv')}
          </Button>
        </section>
      </div>
    </Sheet>
  )
}
