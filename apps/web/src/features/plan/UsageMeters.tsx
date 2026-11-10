import { formatBytes, formatDate } from '@jotno/shared/format'
import type { UsageDto } from '@jotno/shared/types/records'
import { QuotaMeter } from '~/components/ui/QuotaMeter'
import { useI18n } from '~/i18n/context'

/** The four plan meters (01 §12.1): members, storage, AI reads and AI questions this month. */
export function UsageMeters({ usage }: { usage: UsageDto }) {
  const { t, locale } = useI18n()
  return (
    <div className="space-y-4">
      <QuotaMeter
        label={t('settings.membersQuota')}
        used={usage.members}
        limit={usage.membersLimit}
        valueLabel={t('family.memberCount', { n: usage.members, max: usage.membersLimit })}
      />
      <QuotaMeter
        label={t('settings.storage')}
        used={Math.round(usage.storageBytes / (1024 * 1024))}
        limit={Math.round(usage.storageLimitBytes / (1024 * 1024))}
        valueLabel={t('settings.storageUsed', {
          used: formatBytes(usage.storageBytes, locale),
          limit: formatBytes(usage.storageLimitBytes, locale),
        })}
      />
      <QuotaMeter label={t('plan.aiReads')} used={usage.aiUploads} limit={usage.aiUploadsLimit} />
      <QuotaMeter label={t('plan.aiQuestions')} used={usage.aiQuestions} limit={usage.aiQuestionsLimit} />
      <p className="text-sm text-ink-2">{t('plan.resets', { date: formatDate(usage.resetsAt, locale, 'dayMonth') })}</p>
    </div>
  )
}
