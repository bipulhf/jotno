import { addDays, toLocalDate } from '@jotno/shared/dates'
import { formatDate } from '@jotno/shared/format'
import type { ReminderDto } from '@jotno/shared/types/reminders'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { Bell, BellRing, Pause, Play, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { RowsSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { type MenuItem, OverflowMenu } from '~/components/ui/OverflowMenu'
import { PageContainer } from '~/components/ui/PageContainer'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { enablePush, type PushState, pushState } from '~/lib/push'
import { useFamily, useMe } from '~/lib/queries'
import { NewReminderSheet } from './NewReminderSheet'
import { PushNotice } from './PushNotice'
import { dhakaDay, remindersKey, useReminders } from './queries'
import { ReminderRow } from './ReminderRow'

type Seg = 'today' | 'upcoming' | 'paused'

/** Reminders (02 §6.12): Today / Upcoming / Paused; create custom reminders; pause, resume, delete. */
export function RemindersPage() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const qc = useQueryClient()
  const family = useFamily()
  const me = useMe()
  const q = useReminders()
  const [seg, setSeg] = useState<Seg>('today')
  const [push, setPush] = useState<PushState>('default')
  const [create, setCreate] = useState(false)
  const [del, setDel] = useState<ReminderDto | null>(null)
  useEffect(() => setPush(pushState()), [])

  const today = q.data?.today ?? toLocalDate(new Date())
  const all = q.data?.reminders ?? []
  const paused = all.filter((r) => !r.active)
  const live = all.filter((r) => r.active && r.next)
  const list =
    seg === 'paused'
      ? paused
      : live.filter((r) =>
          seg === 'today' ? dhakaDay(r.next as string) === today : dhakaDay(r.next as string) !== today,
        )
  const members = new Map((family.data?.members ?? []).map((m) => [m.id, m]))
  // Upcoming is grouped under day headings ("Tomorrow", "Wed, 12 Nov"), so rows don't repeat the date.
  const groups: [string | null, ReminderDto[]][] =
    seg === 'upcoming'
      ? [
          ...list
            .reduce((m, r) => {
              const d = dhakaDay(r.next as string)
              return m.set(d, [...(m.get(d) ?? []), r])
            }, new Map<string, ReminderDto[]>())
            .entries(),
        ]
      : [[null, list]]
  const dayLabel = (day: string) =>
    day === addDays(today, 1)
      ? t('reminders.tomorrow')
      : `${new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`))}, ${formatDate(day, locale, 'dayMonth')}`
  const newButton = (
    <Button icon={<Plus size={20} aria-hidden />} onClick={() => setCreate(true)}>
      {t('reminders.new')}
    </Button>
  )
  const menuFor = (r: ReminderDto): MenuItem[] =>
    r.canEdit
      ? [
          r.active
            ? {
                key: 'pause',
                label: t('reminders.pause'),
                icon: <Pause size={20} aria-hidden />,
                onSelect: () => void patch(r, { active: false }, t('reminders.pausedDone')),
              }
            : {
                key: 'resume',
                label: t('reminders.resume'),
                icon: <Play size={20} aria-hidden />,
                onSelect: () => void patch(r, { active: true, pausedUntil: null }, t('reminders.resumed')),
              },
          {
            key: 'delete',
            label: t('action.delete'),
            icon: <Trash2 size={20} aria-hidden />,
            destructive: true,
            onSelect: () => setDel(r),
          },
        ]
      : []

  const patch = async (r: ReminderDto, body: Record<string, unknown>, done: string) => {
    try {
      await api.patch(`/reminders/${r.id}`, body)
      await qc.invalidateQueries({ queryKey: remindersKey })
      toast.success(done)
    } catch (e) {
      toast.error(errorMessage(e, t))
    }
  }

  return (
    <>
      <AppBar
        title={t('reminders.title')}
        onBack={() => (router.history.length > 1 ? router.history.back() : void navigate({ to: '/app/family' }))}
      />
      <PageContainer className="space-y-4">
        {push === 'default' ? (
          <Card tone="tinted" className="flex flex-wrap items-center gap-3 p-4">
            <BellRing size={22} aria-hidden className="shrink-0 text-primary" />
            <p className="min-w-0 flex-1">{t('reminders.push.ask')}</p>
            <Button size="sm" onClick={async () => setPush(await enablePush())}>
              {t('reminders.push.enable')}
            </Button>
          </Card>
        ) : (
          <PushNotice state={push} />
        )}
        {all.length ? (
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl
              label={t('reminders.show')}
              className="w-full md:w-[420px]"
              value={seg}
              onChange={setSeg}
              segments={[
                { value: 'today', label: t('reminders.today') },
                { value: 'upcoming', label: t('reminders.upcoming') },
                { value: 'paused', label: t('reminders.paused') },
              ]}
            />
            {/* tablets and laptops: the action sits beside the filter instead of after a long list */}
            <div className="hidden md:ml-auto md:block">{newButton}</div>
          </div>
        ) : null}
        {q.isPending ? (
          <RowsSkeleton rows={3} heading trailing />
        ) : q.isError ? (
          <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
        ) : !all.length ? (
          <EmptyState
            icon={<Bell size={28} aria-hidden />}
            title={t('reminders.none')}
            body={t('reminders.emptyBody')}
            action={newButton}
          />
        ) : !list.length ? (
          <EmptyState
            icon={<Bell size={28} aria-hidden />}
            title={t(`reminders.empty.${seg}`)}
            body={seg === 'paused' ? undefined : t('reminders.emptyBody')}
          />
        ) : (
          <div className="grid items-start gap-4 xl:grid-cols-2">
            {groups.map(([day, rows]) => (
              <section key={day ?? 'all'} aria-label={day ? dayLabel(day) : undefined} className="space-y-2">
                {day ? <h2 className="px-1 text-sm font-semibold text-ink-2">{dayLabel(day)}</h2> : null}
                <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
                  {rows.map((r) => (
                    <ReminderRow
                      key={r.id}
                      reminder={r}
                      member={members.get(r.memberId)}
                      trailing={menuFor(r).length ? <OverflowMenu items={menuFor(r)} title={r.title} /> : null}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
        {all.length && !q.isPending ? <div className="md:hidden">{newButton}</div> : null}
      </PageContainer>
      {family.data ? (
        <NewReminderSheet
          open={create}
          onOpenChange={setCreate}
          defaultMember={me.data?.memberId ?? family.data.members[0]?.id ?? ''}
          onSaved={() => setPush(pushState())}
        />
      ) : null}
      <ConfirmSheet
        open={del !== null}
        onOpenChange={(o) => !o && setDel(null)}
        title={t('reminders.deleteTitle')}
        body={t('reminders.deleteBody')}
        confirmLabel={t('action.delete')}
        destructive
        onConfirm={async () => {
          if (!del) return
          try {
            await api.delete(`/reminders/${del.id}`)
            await qc.invalidateQueries({ queryKey: remindersKey })
            setDel(null)
          } catch (e) {
            toast.error(errorMessage(e, t))
          }
        }}
      />
    </>
  )
}
