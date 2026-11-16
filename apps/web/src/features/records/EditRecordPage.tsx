import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'
import { FormSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { ChipGroup } from '~/components/ui/ChipGroup'
import { ErrorState } from '~/components/ui/ErrorState'
import { useT } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { useFamily } from '~/lib/queries'
import { rk, useRecord } from '~/lib/record-queries'
import { initialFromRecord, RecordForm, type RecordFormType } from './RecordForm'

const EDITABLE_TYPES: RecordFormType[] = ['prescription', 'test_report', 'bill', 'other']

export function EditRecordPage({ recordId }: { recordId: string }) {
  const t = useT()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const rec = useRecord(recordId)
  const family = useFamily()
  const [type, setType] = useState<RecordFormType | null>(null)
  const back = () => void navigate({ to: '/app/records/$recordId', params: { recordId } })
  const r = rec.data
  const formType = (type ??
    (r && EDITABLE_TYPES.includes(r.type as RecordFormType) ? r.type : 'other')) as RecordFormType
  return (
    <>
      <AppBar title={t('records.action.edit')} onBack={back} />
      {rec.isPending || family.isPending ? (
        <div className="p-4">
          <FormSkeleton fields={4} />
        </div>
      ) : rec.isError || !r || !family.data ? (
        <div className="p-4">
          <ErrorState message={errorMessage(rec.error, t)} onRetry={() => void rec.refetch()} />
        </div>
      ) : (
        <>
          {r.type !== 'pharmacy_entry' && r.type !== 'vaccination' ? (
            <div className="mx-auto w-full max-w-5xl px-4 pt-5 md:px-6 lg:px-8">
              <ChipGroup
                label={t('records.whatIsThis')}
                value={formType}
                allowDeselect={false}
                onChange={(v) => v && setType(v)}
                options={EDITABLE_TYPES.map((x) => ({ value: x, label: t(`recordType.${x}`) }))}
              />
            </div>
          ) : null}
          <RecordForm
            key={formType}
            family={family.data}
            lockMember
            initial={initialFromRecord(r, r.memberId, formType)}
            submitLabel={t('records.saveChanges')}
            onSubmit={async (v) => {
              try {
                const body: Record<string, unknown> = {
                  recordDate: v.recordDate,
                  notes: v.notes || null,
                  details: v.details,
                }
                if (v.title) body.title = v.title
                if (r.type !== 'pharmacy_entry' && r.type !== 'vaccination') body.type = v.type
                const next = await api.patch(`/records/${recordId}`, body)
                qc.setQueryData(rk.detail(recordId), next)
                await qc.invalidateQueries({ queryKey: ['records', 'list'] })
                toast.success(t('records.saved'))
                back()
              } catch (e) {
                throw new Error(errorMessage(e, t))
              }
            }}
          />
        </>
      )}
    </>
  )
}
