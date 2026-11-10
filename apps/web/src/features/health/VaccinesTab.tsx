import { addDays, toLocalDate } from '@jotno/shared/dates'
import { formatDate } from '@jotno/shared/format'
import type { VaccineDoseDto, VaccineDoseStatus, VaccinesDto } from '@jotno/shared/types/health'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { BellPlus, Plus, Syringe } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { GroupedRowsSkeleton } from '~/components/skeletons/AppSkeletons'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { Chip } from '~/components/ui/Chip'
import { DateField } from '~/components/ui/DateField'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { Sheet } from '~/components/ui/Sheet'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { enablePush } from '~/lib/push'
import { hk, useVaccines } from './queries'

const STATUS_CHIP = {
  done: 'done',
  due: 'needsCheck',
  overdue: 'overdue',
  upcoming: 'neutral',
  waiting: 'neutral',
} as const
const ORDER: VaccineDoseStatus[] = ['overdue', 'due', 'waiting', 'upcoming', 'done']

const urgency = (s: VaccineDoseStatus) => (s === 'overdue' ? 0 : s === 'due' ? 1 : s === 'done' ? 3 : 2)

type Visit = { date: string; status: VaccineDoseStatus; doses: VaccineDoseDto[] }

/** Doses due on the same day are one clinic visit; the visit takes its most urgent status. */
function groupVisits(schedule: VaccineDoseDto[]): Visit[] {
  const by = new Map<string, VaccineDoseDto[]>()
  for (const d of schedule) by.set(d.dueDate, [...(by.get(d.dueDate) ?? []), d])
  return (
    [...by.entries()]
      .map(([date, doses]) => ({
        date,
        doses,
        status: ORDER.find((st) => doses.some((d) => d.status === st)) ?? 'done',
      }))
      // late and due visits first, everything else in date order
      .sort((a, b) => urgency(a.status) - urgency(b.status) || a.date.localeCompare(b.date))
  )
}

/** Vaccines tab (01 §7.4): EPI schedule for under-fives (with DOB), plus other vaccines. */
export function VaccinesTab({ memberId, canEdit }: { memberId: string; canEdit: boolean }) {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const q = useVaccines(memberId)
  const [visit, setVisit] = useState<Visit | null>(null)
  const [given, setGiven] = useState(toLocalDate(new Date()))
  const [place, setPlace] = useState('')
  const [busy, setBusy] = useState(false)
  const [optimistic, setOptimistic] = useState<boolean | null>(null)
  if (q.isPending) return <GroupedRowsSkeleton groups={2} rows={3} />
  if (q.isError) return <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
  const v = q.data
  const visits = groupVisits(v.schedule)
  // a visit can be recorded from two weeks before its date
  const soon = addDays(toLocalDate(new Date()), 14)
  const open = visits.filter((g) => g.status !== 'done')
  const done = visits.filter((g) => g.status === 'done')

  const toggle = async (on: boolean) => {
    setOptimistic(on)
    try {
      const next = await api.put<VaccinesDto>(`/members/${memberId}/epi`, { on })
      qc.setQueryData(hk.vaccines(memberId), next)
      await qc.invalidateQueries({ queryKey: ['health', 'coming-up'] })
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setOptimistic(null)
    }
  }
  const remindVisit = async (g: Visit) => {
    const first = g.doses.find((d) => !d.given)
    if (!first) return
    try {
      await enablePush()
      await api.post('/reminders/vaccine', { memberId, scheduleItemId: first.scheduleItemId })
      await qc.invalidateQueries({ queryKey: ['reminders'] })
      toast.success(t('reminders.saved'))
    } catch (e) {
      toast.error(errorMessage(e, t))
    }
  }
  const save = async () => {
    if (!visit) return
    setBusy(true)
    try {
      for (const d of visit.doses.filter((x) => !x.given))
        await api.post(`/members/${memberId}/vaccines/given`, {
          scheduleItemId: d.scheduleItemId,
          givenOn: given,
          place: place || null,
        })
      await qc.invalidateQueries({ queryKey: hk.vaccines(memberId) })
      await qc.invalidateQueries({ queryKey: ['health', 'coming-up'] })
      await qc.invalidateQueries({ queryKey: ['records'] })
      toast.success(t('health.vax.saved'))
      setVisit(null)
      setPlace('')
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      {v.canTrack && canEdit ? (
        <Checkbox
          label={t('health.vax.track')}
          checked={optimistic ?? v.tracking}
          onChange={(e) => void toggle(e.target.checked)}
        />
      ) : null}
      {v.canTrack && canEdit && !v.tracking ? (
        <p className="-mt-4 text-sm text-ink-2">{t('health.vax.trackHint')}</p>
      ) : null}
      {v.tracking ? (
        <section className="space-y-3" aria-labelledby="epi-h">
          <h2 id="epi-h" className="text-md font-semibold">
            {t('health.vax.schedule')}
          </h2>
          {open.map((g) => (
            <article
              key={g.date}
              className="space-y-3 rounded-card border border-line bg-surface p-4"
              aria-label={formatDate(g.date, locale)}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{t('health.vax.visit', { date: formatDate(g.date, locale) })}</p>
                <Chip variant={STATUS_CHIP[g.status]}>{t(`health.vax.status.${g.status}`)}</Chip>
              </div>
              <ul className="space-y-1">
                {g.doses.map((d) => (
                  <li key={d.scheduleItemId} className="flex items-start gap-2">
                    <span aria-hidden className={d.given ? 'text-success-ink' : 'text-ink-3'}>
                      {d.given ? '✓' : '•'}
                    </span>
                    <span className="min-w-0 flex-1">
                      {locale === 'bn' ? d.label.bn : d.label.en}
                      {d.given ? (
                        <span className="block text-sm text-ink-2">
                          {t('health.vax.givenOn', { date: formatDate(d.given.date, locale) })}
                        </span>
                      ) : d.status === 'waiting' ? (
                        <span className="block text-sm text-ink-2">{t('health.vax.status.waiting')}</span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
              {canEdit && g.date > addDays(toLocalDate(new Date()), 1) && g.doses.some((d) => !d.given) ? (
                <Button
                  variant="ghost"
                  block
                  icon={<BellPlus size={18} aria-hidden />}
                  onClick={() => void remindVisit(g)}
                >
                  {t('reminders.vaccineRemind')}
                </Button>
              ) : null}
              {canEdit && g.date <= soon && g.doses.some((d) => !d.given) ? (
                <Button variant="secondary" block onClick={() => setVisit(g)}>
                  {t('health.vax.markVisit')}
                </Button>
              ) : null}
            </article>
          ))}
          {done.length ? (
            <details className="rounded-card border border-line bg-surface">
              <summary className="press flex min-h-12 cursor-pointer items-center px-4 font-medium">
                {t('health.vax.doneVisits', { n: done.length })}
              </summary>
              <ul className="divide-y divide-line border-t border-line">
                {done.flatMap((g) =>
                  g.doses.map((d) => (
                    <li key={d.scheduleItemId} className="px-4 py-2">
                      <p>{locale === 'bn' ? d.label.bn : d.label.en}</p>
                      <p className="text-sm text-ink-2">
                        {d.given ? t('health.vax.givenOn', { date: formatDate(d.given.date, locale) }) : ''}
                      </p>
                    </li>
                  )),
                )}
              </ul>
            </details>
          ) : null}
        </section>
      ) : null}
      <section className="space-y-2" aria-labelledby="vax-other">
        <h2 id="vax-other" className="text-md font-semibold">
          {v.tracking ? t('health.vax.other') : t('health.vax.recorded')}
        </h2>
        {v.other.length ? (
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {v.other.map((o) => (
              <li key={o.id} className="p-4">
                <p className="font-semibold">
                  {o.name}
                  {o.doseNumber > 1 ? ` · ${t('health.vax.dose', { n: o.doseNumber })}` : ''}
                </p>
                <p className="text-sm text-ink-2">
                  {[
                    formatDate(o.givenOn, locale),
                    o.place,
                    o.nextDueOn ? t('health.vax.next', { date: formatDate(o.nextDueOn, locale) }) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </li>
            ))}
          </ul>
        ) : !v.tracking ? (
          <EmptyState
            icon={<Syringe size={28} aria-hidden />}
            title={t('health.vax.emptyTitle')}
            body={t('health.vax.emptyBody')}
          />
        ) : null}
        {canEdit ? (
          <Button
            variant="secondary"
            icon={<Plus size={18} aria-hidden />}
            onClick={() => void navigate({ to: '/app/add/vaccine', search: { member: memberId } })}
          >
            {t('health.vax.add')}
          </Button>
        ) : null}
      </section>
      <Sheet
        open={visit !== null}
        onOpenChange={(o) => !o && setVisit(null)}
        title={visit ? t('health.vax.visit', { date: formatDate(visit.date, locale) }) : ''}
        description={
          visit
            ? visit.doses
                .filter((d) => !d.given)
                .map((d) => (locale === 'bn' ? d.label.bn : d.label.en))
                .join(', ')
            : undefined
        }
        footer={
          <Button block loading={busy} loadingLabel={t('action.saving')} onClick={() => void save()}>
            {t('health.vax.save')}
          </Button>
        }
      >
        <div className="space-y-4">
          <DateField
            label={t('health.vax.givenDate')}
            value={given}
            onChange={(d) => d && setGiven(d)}
            quickChips
            max={toLocalDate(new Date())}
          />
          <TextField
            label={t('records.vaccine.place')}
            optionalLabel={t('common.optional')}
            value={place}
            onChange={(e) => setPlace(e.target.value)}
          />
        </div>
      </Sheet>
    </div>
  )
}
