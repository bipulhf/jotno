import type { MemberDto } from '@jotno/shared/types/api'
import { Link } from '@tanstack/react-router'
import { ChevronRight, UserPlus } from 'lucide-react'
import { useState } from 'react'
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
    <section aria-labelledby="home-family" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="home-family" className="font-heading text-md font-semibold">
          {t('nav.family')}
        </h2>
        <Link
          to="/app/family"
          className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-sunken hover:text-ink"
        >
          {t('action.seeAll')}
        </Link>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {members.slice(0, 6).map((m) => {
          const isSelected = activeMemberId === m.id
          return (
            <li key={m.id}>
              <Link
                to="/app/family/$memberId"
                params={{ memberId: m.id }}
                className={cn(
                  'press flex min-h-14 items-center gap-3 px-4 py-2 transition-colors hover:bg-sunken',
                  isSelected && 'bg-ink/6',
                )}
              >
                <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl} size={32} />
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
            className="press flex min-h-11 w-full items-center gap-2 rounded-full px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-sunken hover:text-ink"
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
