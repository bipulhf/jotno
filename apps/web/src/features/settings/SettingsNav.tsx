import type { LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'

export type SettingsSection = { id: string; label: string; icon: LucideIcon }

/** Desktop: sticky list of the settings sections; follows the scroll and jumps on click. */
export function SettingsNav({ sections }: { sections: SettingsSection[] }) {
  const t = useT()
  const [active, setActive] = useState(sections[0]?.id)
  const ids = sections.map((s) => s.id).join(',')
  useEffect(() => {
    const els = ids
      .split(',')
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null)
    // the section nearest the top of the screen is the current one
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (top) setActive(top.target.id)
      },
      { rootMargin: '-80px 0px -60% 0px' },
    )
    for (const el of els) io.observe(el)
    return () => io.disconnect()
  }, [ids])
  return (
    <nav aria-label={t('settings.sections')} className="sticky top-24 hidden self-start lg:block">
      <ul className="space-y-1">
        {sections.map((s) => {
          const Icon = s.icon
          const on = s.id === active
          return (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={on ? 'true' : undefined}
                onClick={(e) => {
                  e.preventDefault()
                  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
                  document
                    .getElementById(s.id)
                    ?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
                  setActive(s.id)
                }}
                className={cn(
                  'press flex min-h-11 items-center gap-3 rounded-2xl px-3 font-medium transition-colors',
                  on ? 'bg-surface text-ink shadow-soft' : 'text-ink-2 hover:bg-surface/70 hover:text-ink',
                )}
              >
                <span
                  className={cn(
                    'inline-flex size-8 items-center justify-center rounded-xl',
                    on ? 'bg-lilac text-on-accent' : '',
                  )}
                >
                  <Icon size={18} aria-hidden />
                </span>
                {s.label}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
