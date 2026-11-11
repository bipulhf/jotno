import { formatNumber } from '@jotno/shared/format'
import type { AdminAiQualityDto, AdminAnswerQuality, AdminReadingQuality } from '@jotno/shared/types/admin'
import { AdminTableSkeleton } from '~/components/skeletons/AdminSkeletons'
import { ErrorState } from '~/components/ui/ErrorState'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { DataTable } from './DataTable'
import { useAdmin } from './queries'

type Tally = { total: number; changed: number }

/** Parts of the reading shown as columns, in the order people check them on the review screen. */
const COLUMNS = [
  { key: 'medicineName', label: 'admin.quality.medicineName' },
  { key: 'medicineDose', label: 'admin.quality.medicineDose' },
  { key: 'testValue', label: 'admin.quality.testValue' },
  { key: 'recordDate', label: 'admin.quality.recordDate' },
  { key: 'secondLookName', label: 'admin.quality.secondLook' },
] as const

const sum = (fields: Record<string, Tally>): Tally =>
  Object.values(fields).reduce((a, f) => ({ total: a.total + f.total, changed: a.changed + f.changed }), {
    total: 0,
    changed: 0,
  })

/**
 * How often people correct what the AI read, and how they rate chat answers, per model and prompt version (counts only, 01 §14). Lower is better;
 * a new prompt or model shows up as its own row, so a change can be compared with the one before.
 */
export function AiQualitySection() {
  const { t, locale } = useI18n()
  const q = useAdmin<AdminAiQualityDto>('/ai-quality')
  const rate = (f: Tally | undefined) =>
    f?.total
      ? `${formatNumber(Math.round((f.changed / f.total) * 100), locale)}% (${formatNumber(f.changed, locale)}/${formatNumber(f.total, locale)})`
      : '–'
  return (
    <section aria-labelledby="ai-quality" className="space-y-3">
      <div>
        <h2 id="ai-quality" className="font-heading text-md font-semibold">
          {t('admin.quality.title')}
        </h2>
        <p className="text-sm text-ink-2">
          {t('admin.quality.body', { days: formatNumber(q.data?.days ?? 90, locale) })}
        </p>
      </div>
      {q.isPending ? (
        <AdminTableSkeleton rows={2} />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <h3 className="font-heading text-base font-semibold">{t('admin.quality.readingTitle')}</h3>
          <DataTable<AdminReadingQuality>
            caption={t('admin.quality.readingTitle')}
            rows={q.data.reading}
            rowKey={(r) => `${r.model}|${r.promptVersion ?? ''}`}
            empty={t('admin.quality.none')}
            columns={[
              {
                key: 'version',
                label: t('admin.quality.version'),
                cell: (r) => `${r.model} · ${r.promptVersion ?? t('admin.quality.noVersion')}`,
              },
              { key: 'docs', label: t('admin.quality.documents'), cell: (r) => formatNumber(r.documents, locale) },
              { key: 'all', label: t('admin.quality.overall'), cell: (r) => rate(sum(r.fields)) },
              ...COLUMNS.map((c) => ({
                key: c.key,
                label: t(c.label),
                cell: (r: AdminReadingQuality) => rate(r.fields[c.key]),
              })),
            ]}
          />
          <h3 className="pt-2 font-heading text-base font-semibold">{t('admin.quality.answersTitle')}</h3>
          <DataTable<AdminAnswerQuality>
            caption={t('admin.quality.answersTitle')}
            rows={q.data.answers}
            rowKey={(r) => `${r.model ?? ''}|${r.promptVersion ?? ''}`}
            empty={t('admin.quality.noRatings')}
            columns={[
              {
                key: 'version',
                label: t('admin.quality.version'),
                cell: (r) => `${r.model ?? '–'} · ${r.promptVersion ?? t('admin.quality.noVersion')}`,
              },
              { key: 'rated', label: t('admin.quality.rated'), cell: (r) => formatNumber(r.up + r.down, locale) },
              {
                key: 'up',
                label: t('admin.quality.helpful'),
                cell: (r) => rate({ total: r.up + r.down, changed: r.up }),
              },
              { key: 'down', label: t('admin.quality.notHelpful'), cell: (r) => formatNumber(r.down, locale) },
            ]}
          />
          {q.data.downTools.length ? (
            <p className="text-sm text-ink-2">
              {t('admin.quality.downTools', {
                tools: q.data.downTools.map((d) => `${d.tool} (${formatNumber(d.count, locale)})`).join(', '),
              })}
            </p>
          ) : null}
        </>
      )}
    </section>
  )
}
