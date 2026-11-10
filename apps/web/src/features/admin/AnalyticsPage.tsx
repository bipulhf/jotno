import { formatTime } from '@jotno/shared/format'
import type { AdminAnalyticsDto } from '@jotno/shared/types/admin'
import { RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { AdminHeader } from './AdminShell'
import {
  ActivitySection,
  AiSection,
  GrowthSection,
  MoneySection,
  PushJobsSection,
  StorageSection,
} from './AnalyticsSections'
import { useAdmin } from './queries'

type Period = '30' | '90' | '365'
/** Daily window → monthly window shown beside it. */
const MONTHS: Record<Period, number> = { '30': 6, '90': 12, '365': 24 }

/**
 * Platform analytics (admin): growth, activity, plans and revenue, AI usage and cost, storage,
 * notifications and jobs. Aggregates only — the API never reads records, files or chats.
 */
export function AnalyticsPage() {
  const { t, locale } = useI18n()
  const [period, setPeriod] = useState<Period>('90')
  const q = useAdmin<AdminAnalyticsDto>(`/analytics?days=${period}&months=${MONTHS[period]}`)
  return (
    <>
      <AdminHeader
        title={t('admin.nav.analytics')}
        action={
          q.data ? (
            <Button size="sm" variant="ghost" onClick={() => void q.refetch()} loading={q.isFetching}>
              <RefreshCw size={16} aria-hidden />
              {t('admin.analytics.updated', { time: formatTime(new Date(q.data.generatedAt), locale) })}
            </Button>
          ) : null
        }
      />
      <p className="max-w-3xl text-ink-2">{t('admin.analytics.intro')}</p>
      <div className="max-w-md">
        <SegmentedControl<Period>
          label={t('admin.analytics.period')}
          value={period}
          onChange={setPeriod}
          size="sm"
          segments={[
            { value: '30', label: t('admin.analytics.d30') },
            { value: '90', label: t('admin.analytics.d90') },
            { value: '365', label: t('admin.analytics.d365') },
          ]}
        />
      </div>
      {q.isPending ? (
        <ListSkeleton rows={6} label={t('state.loading')} />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
      ) : (
        <div className="space-y-6">
          <GrowthSection a={q.data} />
          <ActivitySection a={q.data} />
          <MoneySection a={q.data} />
          <AiSection a={q.data} />
          <StorageSection a={q.data} />
          <PushJobsSection a={q.data} />
        </div>
      )}
    </>
  )
}
