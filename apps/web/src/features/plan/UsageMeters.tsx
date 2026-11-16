import { formatBytes, formatDate } from '@jotno/shared/format'
import type { UsageDto } from '@jotno/shared/types/records'
import { Bot, Database, MessageCircleQuestion, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { QuotaMeter } from '~/components/ui/QuotaMeter'
import { useI18n } from '~/i18n/context'

function Tile({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-card bg-sunken p-4">
      <span className="border border-line inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface text-ink">
        {icon}
      </span>
      <div className="min-w-0 flex-1 pt-1">{children}</div>
    </div>
  )
}

/** The four plan meters (01 §12.1): members, storage, AI reads and AI questions (this month, or for life). */
export function UsageMeters({ usage }: { usage: UsageDto }) {
  const { t, locale } = useI18n()
  const lifetime = usage.quotaPeriod === 'lifetime'
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Tile icon={<Users size={20} aria-hidden />}>
          <QuotaMeter
            label={t('settings.membersQuota')}
            used={usage.members}
            limit={usage.membersLimit}
            valueLabel={t('family.memberCount', { n: usage.members, max: usage.membersLimit })}
          />
        </Tile>
        <Tile icon={<Database size={20} aria-hidden />}>
          <QuotaMeter
            label={t('settings.storage')}
            used={Math.round(usage.storageBytes / (1024 * 1024))}
            limit={Math.round(usage.storageLimitBytes / (1024 * 1024))}
            valueLabel={t('settings.storageUsed', {
              used: formatBytes(usage.storageBytes, locale),
              limit: formatBytes(usage.storageLimitBytes, locale),
            })}
          />
        </Tile>
        <Tile icon={<Bot size={20} aria-hidden />}>
          <QuotaMeter
            lifetime={lifetime}
            label={t(lifetime ? 'plan.aiReadsLifetime' : 'plan.aiReads')}
            used={usage.aiUploads}
            limit={usage.aiUploadsLimit}
          />
        </Tile>
        <Tile icon={<MessageCircleQuestion size={20} aria-hidden />}>
          <QuotaMeter
            lifetime={lifetime}
            label={t(lifetime ? 'plan.aiQuestionsLifetime' : 'plan.aiQuestions')}
            used={usage.aiQuestions}
            limit={usage.aiQuestionsLimit}
          />
        </Tile>
      </div>
      <p className="text-sm text-ink-2">
        {usage.resetsAt
          ? t('plan.resets', { date: formatDate(usage.resetsAt, locale, 'dayMonth') })
          : t('plan.lifetimeNote')}
      </p>
    </div>
  )
}
