import type { MemberDto } from '@jotno/shared/types/api'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { Plus, Settings, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { FamilyGridSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Chip } from '~/components/ui/Chip'
import { ErrorState } from '~/components/ui/ErrorState'
import { IconButton } from '~/components/ui/IconButton'
import { ListGroup, ListRowStatic } from '~/components/ui/ListRow'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { qk, useFamily, useFamilyInvitations, useMe } from '~/lib/queries'
import { FamilyHealthLinks } from '../health/FamilyHealthLinks'
import { AddMemberSheet } from './AddMemberSheet'
import { memberAge, relationLabel } from './member-meta'

function MemberCard({ m }: { m: MemberDto }) {
  const { t } = useI18n()
  const age = memberAge(m)
  return (
    <Link
      to="/app/family/$memberId"
      params={{ memberId: m.id }}
      className="press flex min-h-40 flex-col items-center gap-2 rounded-card border border-line bg-surface p-3 text-center"
    >
      <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl} size={56} />
      <span className="line-clamp-2 font-semibold break-words text-ink">{m.name}</span>
      <span className="text-sm text-ink-2">
        {relationLabel(t, m)}
        {age ? ` · ${t(`family.age.${age.key}`, { n: age.n })}` : ''}
      </span>
      <span className="text-sm text-ink-2">{m.hasLogin ? t('family.canLogIn') : t('family.profileOnly')}</span>
      {m.role === 'owner' || m.role === 'admin' ? <Chip variant="episode">{t(`family.role.${m.role}`)}</Chip> : null}
    </Link>
  )
}

/** `adding`: opened at /app/family/add, so the add-member modal starts open. */
export function FamilyPage({ adding = false }: { adding?: boolean }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const [addOpen, setAddOpen] = useState(adding)
  const closeAdd = (o: boolean) => {
    setAddOpen(o)
    if (!o && adding) void navigate({ to: '/app/family', replace: true })
  }
  const family = useFamily()
  const me = useMe()
  const qc = useQueryClient()
  const isAdmin = me.data?.role === 'owner' || me.data?.role === 'admin'
  const invites = useFamilyInvitations(isAdmin)

  return (
    <>
      <AppBar
        title={family.data?.name ?? t('nav.family')}
        action={
          <Link
            to="/app/settings"
            aria-label={t('nav.settings')}
            className="press inline-flex size-12 items-center justify-center rounded-full text-ink-2 hover:bg-sunken"
          >
            <Settings size={24} aria-hidden />
          </Link>
        }
      />
      <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-4 md:px-6 lg:px-8">
        {family.isPending ? (
          <FamilyGridSkeleton />
        ) : family.isError ? (
          <ErrorState message={errorMessage(family.error, t)} onRetry={() => void family.refetch()} />
        ) : (
          <>
            <div className="flex items-center gap-2">
              <Chip variant="episode">{locale === 'bn' ? family.data.planName.bn : family.data.planName.en}</Chip>
              <span className="text-sm text-ink-2">
                {t('family.memberCount', { n: family.data.members.length, max: family.data.limits.members })}
              </span>
            </div>
            <section aria-labelledby="members-h" className="space-y-3">
              <h2 id="members-h" className="sr-only">
                {t('family.members')}
              </h2>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                {family.data.members.map((m) => (
                  <MemberCard key={m.id} m={m} />
                ))}
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setAddOpen(true)}
                    className="press flex min-h-40 flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-line-strong/50 p-3 text-center font-semibold text-primary hover:bg-sunken"
                  >
                    <span className="inline-flex size-14 items-center justify-center rounded-full bg-tint">
                      <Plus size={28} aria-hidden />
                    </span>
                    {t('family.addMember')}
                  </button>
                ) : null}
              </div>
            </section>
            {isAdmin && invites.data && invites.data.length > 0 ? (
              <ListGroup title={t('family.pendingInvites')}>
                {invites.data.map((inv) => (
                  <div key={inv.id} className="flex items-center">
                    <div className="flex-1">
                      <ListRowStatic
                        label={inv.inviteeName}
                        description={t('family.inviteWaiting', { relation: t(`relation.${inv.relation}`) })}
                      />
                    </div>
                    <IconButton
                      label={t('family.cancelInvite', { name: inv.inviteeName })}
                      icon={<X size={20} aria-hidden />}
                      onClick={async () => {
                        try {
                          await api.delete(`/invitations/${inv.id}`)
                          await qc.invalidateQueries({ queryKey: qk.familyInvitations })
                        } catch (e) {
                          toast.error(errorMessage(e, t))
                        }
                      }}
                    />
                  </div>
                ))}
              </ListGroup>
            ) : null}
            <FamilyHealthLinks />
          </>
        )}
      </div>
      <AddMemberSheet open={addOpen} onOpenChange={closeAdd} />
    </>
  )
}
