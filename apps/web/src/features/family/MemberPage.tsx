import { formatDate, formatNumber } from '@jotno/shared/format'
import { formatBdPhone } from '@jotno/shared/phone'
import type { AddMemberResult, MemberDto } from '@jotno/shared/types/api'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { KeyRound, Pencil, ShieldCheck, ShieldMinus, UserMinus, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { MemberHeaderSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { AllergyChip, Chip, ConditionChip } from '~/components/ui/Chip'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { ErrorState } from '~/components/ui/ErrorState'
import { ListGroup, ListRowStatic } from '~/components/ui/ListRow'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { type MenuItem, OverflowMenu } from '~/components/ui/OverflowMenu'
import { PageContainer } from '~/components/ui/PageContainer'
import { PhoneField } from '~/components/ui/PhoneField'
import { Sheet } from '~/components/ui/Sheet'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { qk, useMe, useMember } from '~/lib/queries'
import { MedicinesTab } from '../health/MedicinesTab'
import { MemberRecordsTab } from '../health/MemberRecordsTab'
import { type MemberTab, MemberTabs } from '../health/MemberTabs'
import { OverviewHealth } from '../health/OverviewHealth'
import { SpendingView } from '../health/SpendingView'
import { TestsTab } from '../health/TestsTab'
import { VaccinesTab } from '../health/VaccinesTab'
import { MemberReminders } from '../reminders/MemberReminders'
import { MemberCareActions } from '../share/MemberCareActions'
import { LoginShareHelp } from './fields'
import { memberAge, relationLabel } from './member-meta'

function Hero({ m, compact }: { m: MemberDto; compact?: boolean }) {
  const { t } = useI18n()
  const age = memberAge(m)
  if (compact)
    // tabs other than Overview: one line, so the content starts high on the screen
    return (
      <section className="flex items-center gap-3">
        <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl} size={40} />
        <p className="min-w-0 text-ink-2">
          <span className="font-semibold text-ink">{m.name}</span> · {relationLabel(t, m)}
          {age ? ` · ${t(`family.age.${age.key}`, { n: age.n })}` : ''}
        </p>
      </section>
    )
  return (
    <section className="flex flex-col items-center gap-3 text-center md:flex-row md:gap-5 md:text-left">
      <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl} size={88} />
      <div className="min-w-0 space-y-1">
        <p className="font-heading text-[1.625rem] leading-tight font-bold tracking-[-0.02em] text-ink lg:text-[2rem]">
          {m.name}
        </p>
        <p className="text-ink-2">
          {relationLabel(t, m)}
          {age ? ` · ${t(`family.age.${age.key}`, { n: age.n })}` : ''}
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-1.5 empty:hidden md:justify-start">
          {m.bloodGroup !== 'unknown' ? (
            <Chip variant="info">{t('family.bloodPill', { g: m.bloodGroup.replace('-', '−') })}</Chip>
          ) : null}
          {m.allergies.map((a) => (
            <AllergyChip key={a.name} name={a.name} />
          ))}
          {m.conditions.map((c) => (
            <ConditionChip key={c.name} name={c.name} />
          ))}
        </div>
      </div>
    </section>
  )
}

export function MemberPage({ memberId, tab = 'overview' }: { memberId: string; tab?: MemberTab | undefined }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const qc = useQueryClient()
  const me = useMe()
  const member = useMember(memberId)
  const [confirm, setConfirm] = useState<null | 'reset' | 'promote' | 'demote'>(null)
  const [remove, setRemove] = useState(false)
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [upgradePhone, setUpgradePhone] = useState('')
  const [upgradeError, setUpgradeError] = useState<string | undefined>()
  const [upgraded, setUpgraded] = useState<{ name: string; phone: string } | null>(null)
  const role = me.data?.role
  const isAdmin = role === 'owner' || role === 'admin'
  const isSelf = me.data?.memberId === memberId
  const m = member.data

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: qk.member(memberId) })
    await qc.invalidateQueries({ queryKey: qk.family })
  }

  const items: MenuItem[] = []
  if (m && (isAdmin || isSelf))
    items.push({
      key: 'edit',
      label: t('family.editProfile'),
      icon: <Pencil size={20} aria-hidden />,
      onSelect: () => void navigate({ to: '/app/family/$memberId/edit', params: { memberId } }),
    })
  if (m && isAdmin && !m.hasLogin)
    items.push({
      key: 'upgrade',
      label: t('family.giveLogin'),
      icon: <UserPlus size={20} aria-hidden />,
      onSelect: () => setUpgradeOpen(true),
    })
  if (m && isAdmin && m.hasLogin && !isSelf && (m.role !== 'owner' || role === 'owner'))
    items.push({
      key: 'reset',
      label: t('family.resetPassword'),
      icon: <KeyRound size={20} aria-hidden />,
      onSelect: () => setConfirm('reset'),
    })
  if (m && role === 'owner' && m.role === 'member')
    items.push({
      key: 'promote',
      label: t('family.makeAdmin'),
      icon: <ShieldCheck size={20} aria-hidden />,
      onSelect: () => setConfirm('promote'),
    })
  if (m && role === 'owner' && m.role === 'admin')
    items.push({
      key: 'demote',
      label: t('family.removeAdmin'),
      icon: <ShieldMinus size={20} aria-hidden />,
      onSelect: () => setConfirm('demote'),
    })

  // remove (01 §3.8): admins remove members; only the owner removes another admin; never the owner or yourself
  if (m && isAdmin && !isSelf && m.role !== 'owner' && (m.role !== 'admin' || role === 'owner'))
    items.push({
      key: 'remove',
      label: t('lifecycle.remove'),
      icon: <UserMinus size={20} aria-hidden />,
      destructive: true,
      onSelect: () => setRemove(true),
    })

  const age = m ? memberAge(m) : null
  return (
    <>
      <AppBar
        title={m?.name ?? t('family.member')}
        onBack={() => (router.history.length > 1 ? router.history.back() : void navigate({ to: '/app/family' }))}
        overflow={items.length ? <OverflowMenu items={items} title={m?.name} /> : null}
      />
      <PageContainer className="space-y-6 py-5">
        {member.isPending ? (
          <MemberHeaderSkeleton />
        ) : member.isError || !m ? (
          <ErrorState message={errorMessage(member.error, t)} onRetry={() => void member.refetch()} />
        ) : (
          <>
            <Hero m={m} compact={tab !== 'overview'} />
            <MemberTabs memberId={memberId} tab={tab} />
            {tab === 'records' ? <MemberRecordsTab memberId={memberId} /> : null}
            {tab === 'medicines' ? <MedicinesTab memberId={memberId} /> : null}
            {tab === 'tests' ? <TestsTab memberId={memberId} /> : null}
            {tab === 'vaccines' ? <VaccinesTab memberId={memberId} canEdit={isAdmin || isSelf} /> : null}
            {tab === 'spending' ? <SpendingView memberId={memberId} /> : null}
            {tab === 'overview' ? (
              // laptop: care and health on the left, the member's details on the right
              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-8">
                <div className="min-w-0 space-y-6">
                  <MemberCareActions memberId={memberId} canShare={isAdmin || isSelf} />
                  <OverviewHealth memberId={memberId} />
                  <MemberReminders memberId={memberId} />
                </div>
                <div className="min-w-0 space-y-6">
                  <ListGroup title={t('family.details')}>
                    <ListRowStatic
                      label={m.dob || !age ? t('family.dob') : t('family.ageLabel')}
                      value={
                        m.dob
                          ? formatDate(m.dob, locale)
                          : age
                            ? t(`family.age.${age.key}`, { n: age.n })
                            : t('family.notSet')
                      }
                    />
                    <ListRowStatic label={t('family.sex')} value={m.sex ? t(`sex.${m.sex}`) : t('family.notSet')} />
                    <ListRowStatic
                      label={t('family.height')}
                      value={m.heightCm ? `${formatNumber(m.heightCm, locale)} ${t('units.cm')}` : t('family.notSet')}
                    />
                    <ListRowStatic
                      label={t('family.weight')}
                      value={m.weightKg ? `${formatNumber(m.weightKg, locale)} ${t('units.kg')}` : t('family.notSet')}
                      {...(m.bodyUpdatedAt
                        ? { description: t('family.updatedOn', { date: formatDate(m.bodyUpdatedAt, locale) }) }
                        : {})}
                    />
                  </ListGroup>
                  {m.allergies.length > 0 ? (
                    <ListGroup title={t('family.allergies')}>
                      {m.allergies.map((a) => (
                        <ListRowStatic
                          key={a.name}
                          label={a.name}
                          description={[t(`family.severity.${a.severity}`), a.reaction].filter(Boolean).join(' · ')}
                        />
                      ))}
                    </ListGroup>
                  ) : null}
                  <ListGroup title={t('family.account')}>
                    <ListRowStatic
                      label={m.hasLogin ? t('family.canLogIn') : t('family.profileOnly')}
                      description={m.phone ? formatBdPhone(m.phone, locale) : undefined}
                      value={m.role === 'owner' || m.role === 'admin' ? t(`family.role.${m.role}`) : undefined}
                    />
                  </ListGroup>
                  {isAdmin && !m.hasLogin ? (
                    <Button
                      variant="secondary"
                      block
                      icon={<UserPlus size={20} aria-hidden />}
                      onClick={() => setUpgradeOpen(true)}
                    >
                      {t('family.giveLogin')}
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </>
        )}
      </PageContainer>

      <ConfirmSheet
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm ? t(`family.confirm.${confirm}.title`, { name: m?.name ?? '' }) : ''}
        body={
          confirm
            ? t(`family.confirm.${confirm}.body`, {
                name: m?.name ?? '',
                phone: m?.phone ? formatBdPhone(m.phone, locale) : '',
              })
            : ''
        }
        confirmLabel={confirm ? t(`family.confirm.${confirm}.action`) : ''}
        onConfirm={async () => {
          try {
            if (confirm === 'reset') await api.post(`/members/${memberId}/reset-password`)
            if (confirm === 'promote') await api.post(`/members/${memberId}/role`, { role: 'admin' })
            if (confirm === 'demote') await api.post(`/members/${memberId}/role`, { role: 'member' })
            toast.success(t(`family.confirm.${confirm}.done`))
            setConfirm(null)
            await refresh()
          } catch (e) {
            toast.error(errorMessage(e, t))
          }
        }}
      />

      {m ? (
        <ConfirmSheet
          open={remove}
          onOpenChange={setRemove}
          title={t('lifecycle.removeTitle', { name: m.name })}
          body={
            m.hasLogin
              ? t('lifecycle.removeLoginBody', { name: m.name })
              : t('lifecycle.removeProfileBody', { name: m.name })
          }
          confirmLabel={m.hasLogin ? t('lifecycle.remove') : t('lifecycle.deleteForGood')}
          destructive
          {...(m.hasLogin ? {} : { typedWord: m.name })}
          onConfirm={async () => {
            try {
              await api.post(`/members/${memberId}/remove`, m.hasLogin ? {} : { confirm: m.name })
              toast.success(t('lifecycle.removed', { name: m.name }))
              setRemove(false)
              await qc.invalidateQueries()
              await navigate({ to: '/app/family', replace: true })
            } catch (e) {
              toast.error(errorMessage(e, t))
            }
          }}
        />
      ) : null}

      <Sheet
        open={upgradeOpen}
        onOpenChange={(o) => {
          setUpgradeOpen(o)
          if (!o) setUpgraded(null)
        }}
        title={t('family.giveLogin')}
        footer={
          upgraded ? (
            <Button block onClick={() => setUpgradeOpen(false)}>
              {t('action.done')}
            </Button>
          ) : (
            <Button
              block
              onClick={async () => {
                setUpgradeError(undefined)
                try {
                  const r = await api.post<AddMemberResult>(`/members/${memberId}/upgrade`, { phone: upgradePhone })
                  if (r.kind === 'created' && r.member.phone)
                    setUpgraded({ name: r.member.name, phone: r.member.phone })
                  await refresh()
                } catch (e) {
                  setUpgradeError(errorMessage(e, t))
                }
              }}
            >
              {t('family.giveLoginAction')}
            </Button>
          )
        }
      >
        {upgraded ? (
          <LoginShareHelp name={upgraded.name} phone={upgraded.phone} />
        ) : (
          <div className="space-y-3">
            <p className="text-ink-2">{t('family.giveLoginBody', { name: m?.name ?? '' })}</p>
            <PhoneField
              label={t('auth.phone')}
              value={upgradePhone}
              error={upgradeError}
              onChange={(e) => setUpgradePhone(e.target.value)}
            />
          </div>
        )}
      </Sheet>
    </>
  )
}
