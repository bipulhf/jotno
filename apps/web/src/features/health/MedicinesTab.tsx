import { localizeDigits } from '@jotno/shared/digits'
import { formatDate } from '@jotno/shared/format'
import type { MedicationDto } from '@jotno/shared/types/health'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { BellPlus, Pill } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { GroupedRowsSkeleton } from '~/components/skeletons/AppSkeletons'
import { Button } from '~/components/ui/Button'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { ReminderSetupSheet, remindable } from '../reminders/ReminderSetupSheet'
import { hk, useMedicines } from './queries'

function MedRow({
  m,
  onStop,
  onRemind,
}: {
  m: MedicationDto
  onStop?: (() => void) | undefined
  onRemind?: (() => void) | undefined
}) {
  const { t, locale } = useI18n()
  const until = m.stoppedOn
    ? t('health.med.stoppedOn', { date: formatDate(m.stoppedOn, locale) })
    : m.isContinuing
      ? t('health.med.ongoing')
      : m.endDate
        ? t('health.med.until', { date: formatDate(m.endDate, locale) })
        : null
  return (
    <li className="space-y-2 p-4">
      <div className="min-w-0">
        <p className="font-semibold break-words">{m.name}</p>
        <p className="text-sm text-ink-2">
          {[
            m.generic,
            m.dosePattern ? localizeDigits(m.dosePattern, locale) : null,
            m.timing !== 'none' ? t(`records.timing.${m.timing}`) : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p className="text-sm text-ink-2">
          {[t('health.med.since', { date: formatDate(m.startDate, locale) }), until].filter(Boolean).join(' · ')}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          to="/app/records/$recordId"
          params={{ recordId: m.recordId }}
          className="press inline-flex min-h-11 items-center rounded-input px-3 text-sm font-semibold text-primary hover:bg-tint"
        >
          {t('health.med.source')}
        </Link>
        {onRemind ? (
          <Button variant="secondary" size="sm" icon={<BellPlus size={16} aria-hidden />} onClick={onRemind}>
            {t('reminders.remind')}
          </Button>
        ) : null}
        {onStop ? (
          <Button variant="secondary" size="sm" onClick={onStop}>
            {t('health.med.stop')}
          </Button>
        ) : null}
      </div>
    </li>
  )
}

/** Medicines tab (01 §7.1): current (with "mark as stopped") and past grouped by generic. */
export function MedicinesTab({ memberId }: { memberId: string }) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const q = useMedicines(memberId)
  const [stop, setStop] = useState<MedicationDto | null>(null)
  const [remind, setRemind] = useState<MedicationDto | null>(null)
  if (q.isPending) return <GroupedRowsSkeleton groups={2} rows={2} />
  if (q.isError) return <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
  const { current, past } = q.data
  if (!current.length && !past.length)
    return (
      <EmptyState
        icon={<Pill size={28} aria-hidden />}
        title={t('health.med.emptyTitle')}
        body={t('health.med.emptyBody')}
      />
    )
  return (
    <div className="space-y-6">
      <section className="space-y-2" aria-labelledby="meds-current">
        <h2 id="meds-current" className="text-md font-semibold">
          {t('health.med.current')}
        </h2>
        {current.length ? (
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {current.map((m) => (
              <MedRow
                key={m.id}
                m={m}
                onStop={m.canEdit ? () => setStop(m) : undefined}
                onRemind={m.canEdit && remindable(m) ? () => setRemind(m) : undefined}
              />
            ))}
          </ul>
        ) : (
          <p className="text-ink-2">{t('health.med.noneCurrent')}</p>
        )}
      </section>
      <section className="space-y-3" aria-labelledby="meds-past">
        <h2 id="meds-past" className="text-md font-semibold">
          {t('health.med.past')}
        </h2>
        {past.map((g) => (
          <div key={g.generic} className="space-y-1">
            <h3 className="text-sm font-semibold text-ink-2">{g.generic}</h3>
            <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
              {g.items.map((m) => (
                <MedRow key={m.id} m={m} />
              ))}
            </ul>
          </div>
        ))}
        {!past.length ? <p className="text-ink-2">{t('health.med.nonePast')}</p> : null}
      </section>
      {remind ? (
        <ReminderSetupSheet
          open
          onOpenChange={(o) => !o && setRemind(null)}
          recordId={remind.recordId}
          memberId={memberId}
          medicines={[remind]}
          followUp={null}
        />
      ) : null}
      <ConfirmSheet
        open={stop !== null}
        onOpenChange={(o) => !o && setStop(null)}
        title={t('health.med.stopTitle', { name: stop?.name ?? '' })}
        body={t('health.med.stopBody')}
        confirmLabel={t('health.med.stop')}
        onConfirm={async () => {
          if (!stop) return
          try {
            await api.post(`/medicines/${stop.id}/stop`)
            await qc.invalidateQueries({ queryKey: hk.medicines(memberId) })
            await qc.invalidateQueries({ queryKey: ['health', 'coming-up'] })
            toast.success(t('health.med.stopped'))
            setStop(null)
          } catch (e) {
            toast.error(errorMessage(e, t))
          }
        }}
      />
    </div>
  )
}
