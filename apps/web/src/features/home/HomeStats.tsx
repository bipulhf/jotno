import { formatBytes, formatNumber } from '@jotno/shared/format'
import { Link } from '@tanstack/react-router'
import { FileScan, HardDrive, MessageCircleQuestion, Users } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { useUsage } from '~/lib/record-queries'

/** This month's usage as four tiles (members, AI reading, questions, storage); opens the plan page. */
export function HomeStats() {
  const { t, locale } = useI18n()
  const q = useUsage()
  if (!q.data) return null
  const u = q.data
  const n = (v: number) => formatNumber(v, locale)
  const pct = (used: number, limit: number) => (limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0)
  const tiles = [
    {
      key: 'members',
      icon: Users,
      tone: 'bg-lilac',
      value: n(u.members),
      of: n(u.membersLimit),
      ratio: pct(u.members, u.membersLimit),
    },
    {
      key: 'uploads',
      icon: FileScan,
      tone: 'bg-sun',
      value: n(u.aiUploads),
      of: n(u.aiUploadsLimit),
      ratio: pct(u.aiUploads, u.aiUploadsLimit),
    },
    {
      key: 'questions',
      icon: MessageCircleQuestion,
      tone: 'bg-peach',
      value: n(u.aiQuestions),
      of: n(u.aiQuestionsLimit),
      ratio: pct(u.aiQuestions, u.aiQuestionsLimit),
    },
    {
      key: 'storage',
      icon: HardDrive,
      tone: 'bg-lime',
      value: formatBytes(u.storageBytes, locale),
      of: formatBytes(u.storageLimitBytes, locale),
      ratio: pct(u.storageBytes, u.storageLimitBytes),
    },
  ] as const
  return (
    <section aria-labelledby="home-stats">
      <h2 id="home-stats" className="sr-only">
        {t(u.quotaPeriod === 'lifetime' ? 'home.stats.titleLifetime' : 'home.stats.title')}
      </h2>
      <ul
        aria-labelledby="home-stats"
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:gap-3 lg:grid-cols-2 xl:grid-cols-4"
      >
        {tiles.map(({ key, icon: Icon, tone, value, of, ratio }, i) => (
          <li key={key} className="min-w-0">
            <Link
              to="/app/settings/plan"
              className="animate-enter hover-lift flex h-full flex-col justify-between gap-2.5 rounded-sheet border border-line bg-surface p-3.5 md:p-4"
              style={{ '--i': i } as CSSProperties}
            >
              <span className={cn('inline-flex size-10 items-center justify-center rounded-xl text-on-accent', tone)}>
                <Icon size={20} aria-hidden />
              </span>
              <span className="min-w-0 space-y-2">
                <span className="block">
                  <span className="block font-heading text-xl font-semibold tracking-tight text-ink tabular md:text-2xl">
                    {value}
                  </span>
                  <span className="block text-sm leading-snug text-ink-2">{t(`home.stats.${key}`, { of })}</span>
                </span>
                <span aria-hidden className="block h-1.5 w-full overflow-hidden rounded-full bg-sunken">
                  <span
                    className={cn(
                      'block h-full rounded-full transition-all',
                      ratio >= 100 ? 'bg-high' : ratio >= 80 ? 'bg-amber' : 'bg-primary',
                    )}
                    style={{ width: `${Math.max(ratio, ratio > 0 ? 6 : 0)}%` }}
                  />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
