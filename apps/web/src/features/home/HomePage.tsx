import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { Camera, Info, LogOut, Settings, X } from 'lucide-react'
import { useState } from 'react'
import { useAddSheet } from '~/components/shell/add-sheet-context'
import { MemberStripSkeleton, RecordRowsSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { IconButton } from '~/components/ui/IconButton'
import { Logo } from '~/components/ui/Logo'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { MemberStrip } from '~/components/ui/MemberStrip'
import { OverflowMenu } from '~/components/ui/OverflowMenu'
import { RecordRow, RecordRowList, recordRowClass } from '~/components/ui/RecordRow'
import { recordRowProps } from '~/features/records/record-display'
import { useIsDesktop } from '~/hooks/use-media-query'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { logout } from '~/lib/logout'
import { qk, useFamily, useMe } from '~/lib/queries'
import { useRecordList } from '~/lib/record-queries'
import { HomeHealth } from '../health/HomeHealth'
import { greetingKey } from './greeting'
import { HomeFamily } from './HomeFamily'
import { HomeHero } from './HomeHero'
import { HomeNeeds, HomeQuickAdd, HomeSpendRow } from './HomeNeeds'
import { HomeStats } from './HomeStats'
import { InvitationCards } from './InvitationCards'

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
  const isDesktop = useIsDesktop()
  const [member, setMember] = useState<string | null>(null)
  const recent = useRecordList({ member: member ?? undefined }, 5)
  const recentItems = recent.data?.pages[0]?.items ?? []
  const members = new Map((family.data?.members ?? []).map((m) => [m.id, m]))
  const meMember = family.data?.members.find((m) => m.id === me.data?.memberId)
  const firstName = (meMember?.name ?? me.data?.user.name ?? '').split(' ')[0] ?? ''
  const greeting = t(`home.greeting.${greetingKey(new Date())}`, { name: firstName })
  const defaultMemberId = member ?? me.data?.memberId ?? family.data?.members[0]?.id ?? ''
  const canAddMember = me.data?.role === 'owner' || me.data?.role === 'admin'

  const needs = (
    <>
      <HomeNeeds memberId={member} members={members} />
      <HomeQuickAdd memberId={member} defaultMemberId={defaultMemberId} />
    </>
  )

  const recentSection = (
    <section aria-labelledby="recent" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="recent" className="font-heading text-md font-bold lg:text-lg">
          {t('home.recent')}
        </h2>
        {recentItems.length ? (
          <Link
            to="/app/records"
            search={member ? { member } : {}}
            className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-primary transition-colors hover:bg-sunken"
          >
            {t('action.seeAll')}
          </Link>
        ) : null}
      </div>
      {recent.isPending ? (
        <RecordRowsSkeleton rows={4} />
      ) : recent.isError ? (
        <ErrorState message={errorMessage(recent.error, t)} onRetry={() => void recent.refetch()} />
      ) : recentItems.length ? (
        <RecordRowList>
          {recentItems.map((r) => (
            <li key={r.id}>
              <Link to="/app/records/$recordId" params={{ recordId: r.id }} className={recordRowClass()}>
                <RecordRow {...recordRowProps(r, members.get(r.memberId), t, locale)} />
              </Link>
            </li>
          ))}
        </RecordRowList>
      ) : (
        <EmptyState
          icon={<Camera size={28} aria-hidden />}
          title={t('empty.recordsTitle')}
          body={t('empty.recordsBody')}
          action={
            <Button block variant="cta" onClick={() => add.open(member)}>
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
      <div className="w-full space-y-5 px-4 py-4 md:px-6 lg:px-8 lg:py-6">
        <HomeHero greeting={greeting} familyName={family.data?.name ?? ''} />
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
        {isDesktop ? (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_310px] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
            <div className="min-w-0 space-y-5">
              <NoticeCard />
              <InvitationCards />
              {needs}
              {recentSection}
              <HomeSpendRow memberId={member} />
              <HomeStats />
            </div>
            <aside className="min-w-0 space-y-5" aria-label={t('home.side')}>
              <HomeHealth member={member} members={members} />
              <HomeFamily members={family.data?.members ?? []} canAdd={canAddMember} activeMemberId={member} />
            </aside>
          </div>
        ) : (
          <div className="min-w-0 space-y-5">
            <NoticeCard />
            <InvitationCards />
            {needs}
            {recentSection}
            <aside className="min-w-0 space-y-5 empty:hidden" aria-label={t('home.side')}>
              <HomeHealth member={member} members={members} />
            </aside>
            <HomeSpendRow memberId={member} />
            <HomeStats />
            <HomeFamily members={family.data?.members ?? []} canAdd={canAddMember} activeMemberId={member} />
          </div>
        )}
      </div>
    </>
  )
}
