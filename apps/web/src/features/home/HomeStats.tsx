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
  const tiles = [
    { key: 'members', icon: Users, tone: 'bg-lilac', value: n(u.members), of: n(u.membersLimit) },
    { key: 'uploads', icon: FileScan, tone: 'bg-sun', value: n(u.aiUploads), of: n(u.aiUploadsLimit) },
    {
      key: 'questions',
      icon: MessageCircleQuestion,
      tone: 'bg-peach',
      value: n(u.aiQuestions),
      of: n(u.aiQuestionsLimit),
    },
    {
      key: 'storage',
      icon: HardDrive,
      tone: 'bg-lime',
      value: formatBytes(u.storageBytes, locale),
      of: formatBytes(u.storageLimitBytes, locale),
    },
  ] as const
  return (
    <section aria-labelledby="home-stats">
      <h2 id="home-stats" className="sr-only">
        {t(u.quotaPeriod === 'lifetime' ? 'home.stats.titleLifetime' : 'home.stats.title')}
      </h2>
      <ul
        // biome-ignore lint/a11y/noNoninteractiveTabindex: scrolls sideways on phones, so it must be focusable
        tabIndex={0}
        aria-labelledby="home-stats"
        className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0"
      >
        {tiles.map(({ key, icon: Icon, tone, value, of }, i) => (
          <li key={key} className="w-[44%] shrink-0 snap-start md:w-auto">
            <Link
              to="/app/settings/plan"
              className="animate-enter hover-lift flex h-full flex-col gap-3 rounded-sheet border border-line bg-surface p-4"
              style={{ '--i': i } as CSSProperties}
            >
              <span className={cn('inline-flex size-10 items-center justify-center rounded-xl text-on-accent', tone)}>
                <Icon size={20} aria-hidden />
              </span>
              <span>
                <span className="block font-heading text-2xl font-semibold tracking-tight text-ink tabular">
                  {value}
                </span>
                <span className="block text-sm text-ink-2">{t(`home.stats.${key}`, { of })}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
