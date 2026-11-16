import { formatBytes, formatNumber } from '@jotno/shared/format'
import { Link } from '@tanstack/react-router'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { useUsage } from '~/lib/record-queries'

/** This month's usage (members, AI reading, questions, storage) as four quiet meters; opens the plan page. */
export function HomeStats() {
  const { t, locale } = useI18n()
  const q = useUsage()
  if (!q.data) return null
  const u = q.data
  const n = (v: number) => formatNumber(v, locale)
  const pct = (used: number, limit: number) => (limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0)
  const rows = [
    { key: 'members', value: n(u.members), of: n(u.membersLimit), ratio: pct(u.members, u.membersLimit) },
    { key: 'uploads', value: n(u.aiUploads), of: n(u.aiUploadsLimit), ratio: pct(u.aiUploads, u.aiUploadsLimit) },
    {
      key: 'questions',
      value: n(u.aiQuestions),
      of: n(u.aiQuestionsLimit),
      ratio: pct(u.aiQuestions, u.aiQuestionsLimit),
    },
    {
      key: 'storage',
      value: formatBytes(u.storageBytes, locale),
      of: formatBytes(u.storageLimitBytes, locale),
      ratio: pct(u.storageBytes, u.storageLimitBytes),
    },
  ] as const
  return (
    <section aria-labelledby="home-stats" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="home-stats" className="font-heading text-md font-semibold">
          {t(u.quotaPeriod === 'lifetime' ? 'home.stats.titleLifetime' : 'home.stats.title')}
        </h2>
        <Link
          to="/app/settings/plan"
          className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-sunken hover:text-ink"
        >
          {t('settings.plan')}
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-x-5 gap-y-4 rounded-2xl border border-line bg-surface p-4">
        {rows.map(({ key, value, of, ratio }) => (
          <li key={key} className="min-w-0 space-y-1.5">
            <p className="font-heading text-lg leading-none font-semibold tracking-tight text-ink tabular">{value}</p>
            <p className="text-sm leading-snug text-ink-2">{t(`home.stats.${key}`, { of })}</p>
            <span aria-hidden className="block h-1 w-full overflow-hidden rounded-full bg-sunken">
              <span
                className={cn(
                  'block h-full rounded-full',
                  ratio >= 100 ? 'bg-high' : ratio >= 80 ? 'bg-amber' : 'bg-ink',
                )}
                style={{ width: `${Math.max(ratio, ratio > 0 ? 4 : 0)}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
