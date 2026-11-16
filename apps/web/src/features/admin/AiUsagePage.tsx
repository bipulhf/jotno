import { formatNumber } from '@jotno/shared/format'
import type { AdminAiUsageRow, AdminModelPrice } from '@jotno/shared/types/admin'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { AdminTableSkeleton } from '~/components/skeletons/AdminSkeletons'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { Sheet } from '~/components/ui/Sheet'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { AdminHeader } from './AdminShell'
import { AiQualitySection } from './AiQualitySection'
import { ChatModelSettings } from './ChatModelSettings'
import { DataTable } from './DataTable'
import { useAdmin } from './queries'

/** AI usage (01 §14): this month per family, and the model price table used for estimates. */
export function AiUsagePage() {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const q = useAdmin<{ families: AdminAiUsageRow[]; prices: AdminModelPrice[] }>('/ai-usage')
  const [edit, setEdit] = useState<AdminModelPrice | null>(null)
  const n = (v: number) => formatNumber(v, locale)
  return (
    <>
      <AdminHeader title={t('admin.nav.ai')} description={t('admin.desc.ai')} />
      <ChatModelSettings />
      <AiQualitySection />
      {q.isPending ? (
        <AdminTableSkeleton rows={4} />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <h2 className="font-heading text-md font-semibold">{t('admin.ai.families')}</h2>
          <DataTable
            caption={t('admin.ai.families')}
            rows={q.data.families}
            rowKey={(r) => r.familyId}
            empty={t('admin.ai.noneYet')}
            columns={[
              { key: 'family', label: t('admin.col.family'), cell: (r) => r.familyName },
              { key: 'up', label: t('plan.aiReads'), cell: (r) => n(r.aiUploads) },
              { key: 'q', label: t('plan.aiQuestions'), cell: (r) => n(r.aiQuestions) },
              { key: 'tok', label: t('admin.ai.tokens'), cell: (r) => `${n(r.inputTokens)} / ${n(r.outputTokens)}` },
              { key: 'cost', label: t('admin.col.cost'), cell: (r) => `$${r.costUsd.toFixed(3)}` },
            ]}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-md font-semibold">{t('admin.ai.prices')}</h2>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                setEdit({ model: '', inputPerMtokUsd: 0, outputPerMtokUsd: 0, cachedInputPerMtokUsd: null })
              }
            >
              {t('admin.ai.addPrice')}
            </Button>
          </div>
          <DataTable
            caption={t('admin.ai.prices')}
            rows={q.data.prices}
            rowKey={(r) => r.model}
            empty={t('admin.empty')}
            columns={[
              { key: 'model', label: t('admin.col.model'), cell: (r) => r.model },
              { key: 'in', label: t('admin.ai.input'), cell: (r) => `$${r.inputPerMtokUsd}` },
              {
                key: 'cached',
                label: t('admin.ai.cachedInput'),
                cell: (r) =>
                  r.cachedInputPerMtokUsd === null ? t('admin.ai.cachedSame') : `$${r.cachedInputPerMtokUsd}`,
              },
              { key: 'out', label: t('admin.ai.output'), cell: (r) => `$${r.outputPerMtokUsd}` },
            ]}
            actions={(r) => (
              <Button size="sm" variant="secondary" onClick={() => setEdit(r)}>
                {t('action.edit')}
              </Button>
            )}
          />
        </>
      )}
      <Sheet
        open={edit !== null}
        onOpenChange={(o) => !o && setEdit(null)}
        title={edit?.model || t('admin.ai.addPrice')}
        footer={
          <Button
            block
            disabled={!edit?.model.trim()}
            onClick={async () => {
              if (!edit) return
              try {
                await api.put('/admin/ai-prices', { ...edit, model: edit.model.trim() })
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
              label={t('admin.col.model')}
              value={edit.model}
              onChange={(e) => setEdit({ ...edit, model: e.target.value })}
            />
            <TextField
              label={t('admin.ai.input')}
              type="number"
              inputMode="decimal"
              value={String(edit.inputPerMtokUsd)}
              onChange={(e) => setEdit({ ...edit, inputPerMtokUsd: Number(e.target.value || 0) })}
            />
            <TextField
              label={t('admin.ai.cachedInput')}
              hint={t('admin.ai.cachedHint')}
              type="number"
              inputMode="decimal"
              value={edit.cachedInputPerMtokUsd === null ? '' : String(edit.cachedInputPerMtokUsd)}
              onChange={(e) =>
                setEdit({ ...edit, cachedInputPerMtokUsd: e.target.value === '' ? null : Number(e.target.value) })
              }
            />
            <TextField
              label={t('admin.ai.output')}
              type="number"
              inputMode="decimal"
              value={String(edit.outputPerMtokUsd)}
              onChange={(e) => setEdit({ ...edit, outputPerMtokUsd: Number(e.target.value || 0) })}
            />
          </div>
        ) : null}
      </Sheet>
    </>
  )
}
