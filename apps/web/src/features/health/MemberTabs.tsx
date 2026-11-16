import { Link } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'

export const MEMBER_TABS = ['overview', 'records', 'medicines', 'tests', 'vaccines', 'spending'] as const
export type MemberTab = (typeof MEMBER_TABS)[number]

/** Scrollable tab bar, sticky under the app bar (02 §6.9). Tabs are links so Back works. */
export function MemberTabs({ memberId, tab }: { memberId: string; tab: MemberTab }) {
  const { t } = useI18n()
  const bar = useRef<HTMLUListElement>(null)
  // keep the active tab in view on narrow screens
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-centre when the tab changes
  useEffect(() => {
    const el = bar.current?.querySelector<HTMLElement>('[aria-current="page"]')
    el?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [tab])
  return (
    <nav
      aria-label={t('health.tabs.label')}
      className="sticky top-14 z-20 -mx-4 border-b border-line bg-bg/92 backdrop-blur-md md:-mx-6 lg:top-16 lg:-mx-8"
    >
      <ul ref={bar} className="flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] md:px-6 lg:px-8">
        {MEMBER_TABS.map((k) => (
          <li key={k} className="shrink-0">
            <Link
              to="/app/family/$memberId"
              params={{ memberId }}
              search={k === 'overview' ? {} : { tab: k }}
              replace
              aria-current={tab === k ? 'page' : undefined}
              className={cn(
                'press inline-flex min-h-12 items-center border-b-[3px] px-3 whitespace-nowrap transition-colors',
                tab === k
                  ? 'border-primary font-semibold text-ink'
                  : 'border-transparent font-medium text-ink-2 hover:text-ink',
              )}
            >
              {t(`health.tabs.${k}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
