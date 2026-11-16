import { Link } from '@tanstack/react-router'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import type { SettingsSectionKey } from './settings-sections'

export type SettingsSection = { key: SettingsSectionKey; label: string; icon: LucideIcon; value?: ReactNode }

/**
 * The settings sections as links (`?section=`), so Back returns to where you were.
 * `side`: laptop list beside the open section. `list`: phone and tablet, the first screen of Settings.
 */
export function SettingsNav({
  sections,
  current,
  variant,
}: {
  sections: SettingsSection[]
  current?: SettingsSectionKey | undefined
  variant: 'side' | 'list'
}) {
  const t = useT()
  const side = variant === 'side'
  return (
    <nav aria-label={t('settings.sections')}>
      <ul
        className={
          side ? 'space-y-0.5' : 'divide-y divide-line overflow-hidden rounded-card border border-line bg-surface'
        }
      >
        {sections.map((s) => {
          const Icon = s.icon
          const on = side && s.key === current
          return (
            <li key={s.key}>
              <Link
                to="/app/settings"
                search={{ section: s.key }}
                replace={side}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'press flex items-center gap-3 transition-colors',
                  side
                    ? cn(
                        'min-h-11 rounded-xl px-3 text-sm',
                        on ? 'bg-ink/6 font-semibold text-ink' : 'font-medium text-ink-2 hover:bg-ink/5 hover:text-ink',
                      )
                    : 'min-h-14 px-4 py-2 hover:bg-sunken',
                )}
              >
                <Icon size={side ? 18 : 22} aria-hidden className={cn('shrink-0', !side && 'text-ink-2')} />
                <span className={cn('min-w-0 flex-1', !side && 'font-medium text-ink')}>{s.label}</span>
                {!side && s.value ? <span className="max-w-[45%] shrink-0 truncate text-ink-2">{s.value}</span> : null}
                {side ? null : <ChevronRight size={20} aria-hidden className="shrink-0 text-ink-3" />}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
