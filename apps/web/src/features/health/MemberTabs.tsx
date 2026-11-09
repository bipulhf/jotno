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
      className="sticky top-[56px] z-20 -mx-4 border-b border-line bg-bg/95 backdrop-blur-sm"
    >
      <ul ref={bar} className="flex gap-1 overflow-x-auto px-4 [scrollbar-width:none]">
        {MEMBER_TABS.map((k) => (
          <li key={k} className="shrink-0">
            <Link
              to="/app/family/$memberId"
              params={{ memberId }}
              search={{ tab: k === 'overview' ? undefined : k }}
              replace
              aria-current={tab === k ? 'page' : undefined}
              className={cn(
                'press inline-flex min-h-12 items-center border-b-[3px] px-3 font-medium whitespace-nowrap',
                tab === k ? 'border-primary text-primary' : 'border-transparent text-ink-2',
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
