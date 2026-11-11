import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { Camera, Info, LogOut, Settings, X } from 'lucide-react'
import { type CSSProperties, useEffect, useState } from 'react'
import { useAddSheet } from '~/components/shell/add-sheet-context'
import { MemberStripSkeleton, RecordListSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { EmptyState } from '~/components/ui/EmptyState'
import { IconButton } from '~/components/ui/IconButton'
import { Logo } from '~/components/ui/Logo'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { MemberStrip } from '~/components/ui/MemberStrip'
import { OverflowMenu } from '~/components/ui/OverflowMenu'
import { RecordCard } from '~/components/ui/RecordCard'
import { recordCardProps } from '~/features/records/record-display'
import { useI18n } from '~/i18n/context'
import { api } from '~/lib/api'
import { logout } from '~/lib/logout'
import { qk, useFamily, useMe } from '~/lib/queries'
import { useRecordList } from '~/lib/record-queries'
import { HomeHealth, SpendingCard } from '../health/HomeHealth'
import { greetingKey } from './greeting'
import { HomeFamily } from './HomeFamily'
import { HomeHero } from './HomeHero'
import { HomeStats } from './HomeStats'
import { InvitationCards } from './InvitationCards'
import { ReviewCard } from './ReviewCard'

function useIsXl() {
  const [isXl, setIsXl] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1280px)').matches
      : false,
  )
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mql = window.matchMedia('(min-width: 1280px)')
    const onChange = (e: MediaQueryListEvent) => setIsXl(e.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])
  return isXl
}

function NoticeCard() {
  const { t } = useI18n()
  const me = useMe()
  const qc = useQueryClient()
  const notice = me.data?.notice
  if (!notice) return null
  return (
    <Card tone="tinted" className="flex items-start gap-3 p-4" role="status">
      <Info size={22} aria-hidden className="mt-0.5 shrink-0 text-primary" />
      <p className="flex-1">{t(`home.notice.${notice.kind}`, { family: notice.familyName ?? '' })}</p>
      <IconButton
        label={t('action.close')}
        icon={<X size={20} aria-hidden />}
        onClick={async () => {
          await api.post('/me/notice/dismiss')
          await qc.invalidateQueries({ queryKey: qk.me })
        }}
      />
    </Card>
  )
}

export function HomePage() {
  const { t, locale, setLocale } = useI18n()
  const me = useMe()
  const family = useFamily()
  const navigate = useNavigate()
  const add = useAddSheet()
  const isXl = useIsXl()
  const [member, setMember] = useState<string | null>(null)
  const recent = useRecordList({ member: member ?? undefined }, 5)
  const recentItems = recent.data?.pages[0]?.items ?? []
  const members = new Map((family.data?.members ?? []).map((m) => [m.id, m]))
  const meMember = family.data?.members.find((m) => m.id === me.data?.memberId)
  const firstName = (meMember?.name ?? me.data?.user.name ?? '').split(' ')[0] ?? ''
  const greeting = t(`home.greeting.${greetingKey(new Date())}`, { name: firstName })
  const defaultMemberId = member ?? me.data?.memberId ?? family.data?.members[0]?.id ?? ''
  const canAddMember = me.data?.role === 'owner' || me.data?.role === 'admin'

  const recentSection = (
    <section aria-labelledby="recent" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 id="recent" className="text-md font-semibold lg:text-lg">
          {t('home.recent')}
        </h2>
        {recentItems.length ? (
          <Link
            to="/app/records"
            search={member ? { member } : {}}
            className="inline-flex min-h-11 items-center rounded-full px-3 font-semibold text-primary transition-colors hover:bg-sunken"
          >
            {t('action.seeAll')}
          </Link>
        ) : null}
      </div>
      {recent.isPending ? (
        <RecordListSkeleton rows={4} grid />
      ) : recentItems.length ? (
        <div className="grid gap-2 lg:grid-cols-2 lg:gap-3">
          {recentItems.map((r, i) => (
            <Link
              key={r.id}
              to="/app/records/$recordId"
              params={{ recordId: r.id }}
              className="animate-enter hover-lift block rounded-card"
              style={{ '--i': i } as CSSProperties}
            >
              <RecordCard {...recordCardProps(r, members.get(r.memberId), t, locale)} className="h-full" />
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Camera size={28} aria-hidden />}
          title={t('empty.recordsTitle')}
          body={t('empty.recordsBody')}
          action={
            <Button block onClick={() => add.open(member)}>
              {t('empty.recordsAction')}
            </Button>
          }
        />
      )}
    </section>
  )

  return (
    <>
      <AppBar
        title={t('nav.home')}
        titleHidden
        leading={
          <div className="flex min-w-0 flex-1 items-center gap-2 pl-2">
            <span className="contents lg:hidden">
              <Logo size="sm" />
            </span>
            <p className="truncate font-heading text-lg font-semibold">{family.data?.name ?? t('app.name')}</p>
          </div>
        }
        overflow={
          <OverflowMenu
            label={t('home.accountMenu')}
            triggerIcon={
              meMember ? (
                <MemberAvatar
                  name={meMember.name}
                  colorIndex={meMember.colorIndex}
                  photoUrl={meMember.photoUrl}
                  size={32}
                />
              ) : undefined
            }
            items={[
              {
                key: 'settings',
                label: t('nav.settings'),
                icon: <Settings size={20} aria-hidden />,
                onSelect: () => void navigate({ to: '/app/settings' }),
              },
              {
                key: 'lang',
                label: locale === 'bn' ? 'English' : 'বাংলা',
                icon: (
                  <span className="inline-flex w-5 justify-center font-semibold">{locale === 'bn' ? 'En' : 'বা'}</span>
                ),
                onSelect: async () => {
                  const next = locale === 'bn' ? 'en' : 'bn'
                  await setLocale(next)
                  await api.patch('/me', { locale: next }).catch(() => {})
                },
              },
              {
                key: 'logout',
                label: t('auth.logout'),
                icon: <LogOut size={20} aria-hidden />,
                onSelect: () => void logout(),
              },
            ]}
          />
        }
      />
      <div className="mx-auto max-w-[1400px] space-y-5 px-4 py-4 md:px-6 lg:px-8 lg:py-6">
        {family.isPending ? (
          <MemberStripSkeleton />
        ) : family.data ? (
          <MemberStrip
            label={t('home.filterByMember')}
            members={family.data.members.map((m) => ({
              id: m.id,
              name: m.name,
              colorIndex: m.colorIndex,
              photoUrl: m.photoUrl,
            }))}
            value={member}
            onChange={setMember}
          />
        ) : null}
        {isXl ? (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start xl:gap-6">
            <div className="min-w-0 space-y-5">
              <HomeHero
                greeting={greeting}
                familyName={family.data?.name ?? ''}
                memberId={member}
                defaultMemberId={defaultMemberId}
                compact={recentItems.length > 0}
              />
              <NoticeCard />
              <InvitationCards />
              <ReviewCard memberId={member} />
              <HomeStats />
              {recentSection}
            </div>
            <aside className="min-w-0 space-y-5" aria-label={t('home.side')}>
              <HomeHealth member={member} members={members} />
              <HomeFamily members={family.data?.members ?? []} canAdd={canAddMember} activeMemberId={member} />
            </aside>
          </div>
        ) : (
          <div className="min-w-0 space-y-5">
            <HomeHero
              greeting={greeting}
              familyName={family.data?.name ?? ''}
              memberId={member}
              defaultMemberId={defaultMemberId}
              compact={recentItems.length > 0}
            />
            <NoticeCard />
            <InvitationCards />
            <ReviewCard memberId={member} />
            <aside className="min-w-0 space-y-5 empty:hidden" aria-label={t('home.side')}>
              <HomeHealth member={member} members={members} includeSpending={false} />
            </aside>
            {recentSection}
            <HomeStats />
            {!member ? <SpendingCard /> : null}
            <HomeFamily members={family.data?.members ?? []} canAdd={canAddMember} activeMemberId={member} />
          </div>
        )}
      </div>
    </>
  )
}
