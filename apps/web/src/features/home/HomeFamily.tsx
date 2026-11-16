import type { MemberDto } from '@jotno/shared/types/api'
import { Link } from '@tanstack/react-router'
import { ChevronRight, UserPlus } from 'lucide-react'
import { type CSSProperties, useState } from 'react'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { AddMemberSheet } from '~/features/family/AddMemberSheet'
import { relationLabel } from '~/features/family/member-meta'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'

/** The family at a glance beside Home's main column: each member opens their profile. */
export function HomeFamily({
  members,
  canAdd,
  activeMemberId,
}: {
  members: MemberDto[]
  canAdd: boolean
  activeMemberId?: string | null
}) {
  const t = useT()
  const [adding, setAdding] = useState(false)
  if (!members.length) return null
  return (
    <section
      aria-labelledby="home-family"
      className="home-family-panel animate-enter rounded-sheet border border-line bg-surface p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="home-family" className="text-md font-semibold">
          {t('nav.family')}
        </h2>
        <Link
          to="/app/family"
          className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-primary transition-colors hover:bg-sunken"
        >
          {t('action.seeAll')}
        </Link>
      </div>
      <ul className="mt-1 space-y-1">
        {members.slice(0, 6).map((m, i) => {
          const isSelected = activeMemberId === m.id
          return (
            <li key={m.id} className="animate-enter" style={{ '--i': i } as CSSProperties}>
              <Link
                to="/app/family/$memberId"
                params={{ memberId: m.id }}
                className={cn(
                  'flex min-h-14 items-center gap-3 rounded-card px-2 transition-colors hover:bg-sunken',
                  isSelected && 'bg-tint ring-1 ring-primary/25',
                )}
              >
                <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink">{m.name}</span>
                  <span className="block truncate text-sm text-ink-2">{relationLabel(t, m)}</span>
                </span>
                <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-3" />
              </Link>
            </li>
          )
        })}
      </ul>
      {canAdd ? (
        <>
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-dashed border-line-strong text-sm font-semibold text-ink transition-colors hover:border-primary hover:bg-sunken"
          >
            <UserPlus size={18} aria-hidden />
            {t('home.addMember')}
          </button>
          <AddMemberSheet open={adding} onOpenChange={setAdding} />
        </>
      ) : null}
    </section>
  )
}
