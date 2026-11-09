import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { Camera, Info, LogOut, MessageCircleQuestion, Settings, ShoppingBag, X } from 'lucide-react'
import { useState } from 'react'
import { useAddSheet } from '~/components/shell/add-sheet-context'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { EmptyState } from '~/components/ui/EmptyState'
import { IconButton } from '~/components/ui/IconButton'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { MemberStrip } from '~/components/ui/MemberStrip'
import { OverflowMenu } from '~/components/ui/OverflowMenu'
import { RecordCard } from '~/components/ui/RecordCard'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { recordCardProps } from '~/features/records/record-display'
import { useI18n } from '~/i18n/context'
import { api } from '~/lib/api'
import { logout } from '~/lib/logout'
import { qk, useFamily, useMe } from '~/lib/queries'
import { useRecordList } from '~/lib/record-queries'
import { HomeHealth } from '../health/HomeHealth'
import { greetingKey } from './greeting'
import { InvitationCards } from './InvitationCards'
import { ReviewCard } from './ReviewCard'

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
  const [member, setMember] = useState<string | null>(null)
  const recent = useRecordList({ member: member ?? undefined }, 5)
  const recentItems = recent.data?.pages[0]?.items ?? []
  const members = new Map((family.data?.members ?? []).map((m) => [m.id, m]))
  const meMember = family.data?.members.find((m) => m.id === me.data?.memberId)
  const firstName = (meMember?.name ?? me.data?.user.name ?? '').split(' ')[0] ?? ''
  const greeting = t(`home.greeting.${greetingKey(new Date())}`, { name: firstName })

  return (
    <>
      <AppBar
        title={t('nav.home')}
        titleHidden
        leading={
          <div className="flex min-w-0 flex-1 items-center gap-2 pl-2">
            <img src="/icons/logo-48.webp" alt="" width={28} height={34} className="h-8 w-auto lg:hidden" />
            <p className="truncate font-heading text-lg font-semibold">{greeting}</p>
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
      <div className="mx-auto max-w-[960px] space-y-5 px-4 py-4">
        {family.isPending ? (
          <ListSkeleton rows={2} label={t('state.loading')} />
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
        <NoticeCard />
        <InvitationCards />
        <ReviewCard />
        <HomeHealth member={member} members={members} />
        <section aria-labelledby="recent" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="recent" className="text-md font-semibold">
              {t('home.recent')}
            </h2>
            {recentItems.length ? (
              <Link
                to="/app/records"
                search={member ? { member } : {}}
                className="inline-flex min-h-11 items-center font-semibold text-primary"
              >
                {t('action.seeAll')}
              </Link>
            ) : null}
          </div>
          {recent.isPending ? (
            <ListSkeleton rows={2} label={t('state.loading')} />
          ) : recentItems.length ? (
            <div className="space-y-2">
              {recentItems.map((r) => (
                <Link key={r.id} to="/app/records/$recordId" params={{ recordId: r.id }} className="block rounded-card">
                  <RecordCard {...recordCardProps(r, members.get(r.memberId), t, locale)} />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Camera size={28} aria-hidden />}
              title={t('empty.recordsTitle')}
              body={t('empty.recordsBody')}
              action={
                <Button block onClick={add.open}>
                  {t('empty.recordsAction')}
                </Button>
              }
            />
          )}
        </section>
        {recentItems.length < 5 ? (
          <section aria-labelledby="quick" className="space-y-3">
            <h2 id="quick" className="text-md font-semibold">
              {t('home.quick.title')}
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {[
                { k: 'scan', icon: Camera, onClick: add.open },
                { k: 'pharmacy', icon: ShoppingBag, onClick: add.open },
              ].map(({ k, icon: Icon, onClick }) => (
                <button
                  key={k}
                  type="button"
                  onClick={onClick}
                  className="press flex min-h-24 flex-col items-center justify-center gap-2 rounded-card border border-line bg-surface p-2 text-center text-sm font-medium"
                >
                  <Icon size={24} aria-hidden className="text-primary" />
                  {t(`home.quick.${k}`)}
                </button>
              ))}
              <Link
                to="/app/ask"
                className="press flex min-h-24 flex-col items-center justify-center gap-2 rounded-card border border-line bg-surface p-2 text-center text-sm font-medium"
              >
                <MessageCircleQuestion size={24} aria-hidden className="text-primary" />
                {t('home.quick.ask')}
              </Link>
            </div>
          </section>
        ) : null}
      </div>
    </>
  )
}
