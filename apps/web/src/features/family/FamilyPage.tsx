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
import { PageContainer } from '~/components/ui/PageContainer'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { qk, useFamily, useFamilyInvitations, useMe } from '~/lib/queries'
import { FamilyHealthLinks } from '../health/FamilyHealthLinks'
import { AddMemberSheet } from './AddMemberSheet'
import { MemberCard } from './MemberCard'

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
        large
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
      <PageContainer className="space-y-6">
        {family.isPending ? (
          <FamilyGridSkeleton />
        ) : family.isError ? (
          <ErrorState message={errorMessage(family.error, t)} onRetry={() => void family.refetch()} />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Chip variant="episode">{locale === 'bn' ? family.data.planName.bn : family.data.planName.en}</Chip>
              <span className="text-sm text-ink-2">
                {t('family.memberCount', { n: family.data.members.length, max: family.data.limits.members })}
              </span>
              <span aria-hidden className="h-1.5 w-24 overflow-hidden rounded-full bg-sunken">
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{
                    width: `${Math.min(100, (family.data.members.length / Math.max(1, family.data.limits.members)) * 100)}%`,
                  }}
                />
              </span>
            </div>
            <section aria-labelledby="members-h" className="space-y-3">
              <h2 id="members-h" className="sr-only">
                {t('family.members')}
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3">
                {family.data.members.map((m) => (
                  <li key={m.id}>
                    <MemberCard m={m} />
                  </li>
                ))}
                {isAdmin ? (
                  <li>
                    <button
                      type="button"
                      onClick={() => setAddOpen(true)}
                      className="press flex h-full min-h-24 w-full items-center justify-center gap-3 rounded-[20px] border-2 border-dashed border-line-strong/50 p-4 font-semibold text-primary hover:bg-surface"
                    >
                      <span className="inline-flex size-12 items-center justify-center rounded-full bg-tint">
                        <Plus size={24} aria-hidden />
                      </span>
                      {t('family.addMember')}
                    </button>
                  </li>
                ) : null}
              </ul>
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
      </PageContainer>
      <AddMemberSheet open={addOpen} onOpenChange={closeAdd} />
    </>
  )
}
