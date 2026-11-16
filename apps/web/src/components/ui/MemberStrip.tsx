import { Users } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { MemberAvatar } from './MemberAvatar'

export type StripMember = { id: string; name: string; colorIndex: number; photoUrl?: string | null }

export type MemberStripProps = {
  members: StripMember[]
  value: string | null
  onChange: (id: string | null) => void
  /** Show the "Everyone" option (filters). Off for required pickers (upload). */
  allowEveryone?: boolean
  label: string
  className?: string | undefined
  /** Wrapping pills with a small avatar (toolbars on wide screens) instead of the sideways strip. */
  pills?: boolean
}

/** Horizontal, thumb-friendly member picker. Behaves as a radio group. */
export function MemberStrip({
  members,
  value,
  onChange,
  allowEveryone = true,
  label,
  className,
  pills = false,
}: MemberStripProps) {
  const t = useT()
  const options: (StripMember | null)[] = allowEveryone ? [null, ...members] : members
  const ref = useRef<HTMLDivElement>(null)
  // keep the chosen person visible when the screen opens (strip scrolls sideways on phones)
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the selection or list changes
  useEffect(() => {
    const strip = ref.current
    const el = strip?.querySelector<HTMLElement>('[aria-checked="true"]')
    if (!strip || !el) return
    const left = el.offsetLeft - (strip.clientWidth - el.offsetWidth) / 2
    strip.scrollLeft = Math.max(0, left)
  }, [value, members.length])
  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={label}
      className={cn(
        pills
          ? 'member-pills flex flex-wrap gap-2'
          : 'relative -mx-4 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none]',
        className,
      )}
    >
      {options.map((m) => {
        const id = m?.id ?? null
        const selected = value === id
        const name = m ? m.name : t('member.everyone')
        if (pills)
          return (
            // biome-ignore lint/a11y/useSemanticElements: custom radio with avatar content
            <button
              key={id ?? 'everyone'}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(id)}
              className={cn(
                'press inline-flex min-h-11 items-center gap-2 rounded-full border py-1 pr-3.5 pl-1 text-sm transition-colors',
                selected
                  ? 'border-primary bg-tint font-semibold text-ink'
                  : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink',
              )}
            >
              {m ? (
                <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl ?? null} size={32} />
              ) : (
                <span className="inline-flex size-8 items-center justify-center rounded-full bg-tint text-primary">
                  <Users size={16} aria-hidden />
                </span>
              )}
              <span className="max-w-[10rem] truncate">{name}</span>
            </button>
          )
        return (
          // biome-ignore lint/a11y/useSemanticElements: custom radio with avatar content
          <button
            key={id ?? 'everyone'}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(id)}
            className="press flex w-[72px] shrink-0 flex-col items-center gap-1 rounded-card py-1.5"
          >
            <span
              className={cn(
                'rounded-full p-0.5 ring-2 transition-shadow',
                selected ? 'ring-primary' : 'ring-transparent',
              )}
            >
              {m ? (
                <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl ?? null} size={40} />
              ) : (
                <span className="inline-flex size-10 items-center justify-center rounded-full bg-tint text-primary">
                  <Users size={20} aria-hidden />
                </span>
              )}
            </span>
            <span
              className={cn(
                'line-clamp-1 w-full text-center text-sm',
                selected ? 'font-semibold text-ink' : 'text-ink-2',
              )}
            >
              {name}
            </span>
          </button>
        )
      })}
    </div>
  )
}
