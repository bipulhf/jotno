import type { MemberDto } from '@jotno/shared/types/api'
import { Check } from 'lucide-react'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'

/** Avatar multi-select of members who log in (profile-only members can't receive reminders). */
export function RecipientsPicker({
  members,
  value,
  onChange,
}: {
  members: MemberDto[]
  value: string[]
  onChange: (ids: string[]) => void
}) {
  const t = useT()
  const logins = members.filter((m) => m.hasLogin)
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="font-medium">{t('reminders.recipients')}</legend>
      <div className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {logins.map((m) => {
          const on = value.includes(m.id)
          return (
            // biome-ignore lint/a11y/useSemanticElements: avatar toggle (same pattern as MemberStrip's radios)
            <button
              key={m.id}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => onChange(on ? value.filter((x) => x !== m.id) : [...value, m.id])}
              className="press flex w-[72px] shrink-0 flex-col items-center gap-1 rounded-card py-1.5"
            >
              <span
                className={cn(
                  'relative rounded-full p-0.5 ring-2',
                  on ? 'ring-primary' : 'opacity-60 ring-transparent',
                )}
              >
                <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl} size={40} />
                {on ? (
                  <span className="absolute -right-1 -bottom-1 inline-flex size-5 items-center justify-center rounded-full border-2 border-surface bg-primary text-on-primary">
                    <Check size={12} strokeWidth={3} aria-hidden />
                  </span>
                ) : null}
              </span>
              <span
                className={cn('line-clamp-1 w-full text-center text-sm', on ? 'font-semibold text-ink' : 'text-ink-2')}
              >
                {m.name}
              </span>
            </button>
          )
        })}
      </div>
      <p className="text-sm text-ink-2">{t('reminders.recipientsHint')}</p>
    </fieldset>
  )
}
