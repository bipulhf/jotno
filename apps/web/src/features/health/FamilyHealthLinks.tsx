import { formatTaka } from '@jotno/shared/format'
import { useNavigate } from '@tanstack/react-router'
import { Bell, ChevronRight, Stethoscope, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'
import { useI18n } from '~/i18n/context'
import { useReminders } from '../reminders/queries'
import { useDirectory, useSpending } from './queries'

function Tile({
  icon,
  tone,
  label,
  detail,
  onClick,
}: {
  icon: ReactNode
  tone: string
  label: string
  detail: string | undefined
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press flex w-full items-center gap-3 rounded-card border border-line bg-surface p-4 text-left transition-colors hover:bg-sunken"
    >
      <span className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{label}</span>
        <span className="block min-h-5 text-sm text-ink-2">{detail ?? ''}</span>
      </span>
      <ChevronRight size={20} aria-hidden className="shrink-0 text-ink-2" />
    </button>
  )
}

/** Family tab shortcuts (02 §6.8): this month's spending, active reminders, doctors and hospitals. */
export function FamilyHealthLinks() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const spending = useSpending({})
  const reminders = useReminders()
  const doctors = useDirectory('doctors')
  const facilities = useDirectory('facilities')
  const active = reminders.data?.reminders.filter((r) => r.active).length
  return (
    <section aria-labelledby="family-health" className="space-y-3">
      <h2 id="family-health" className="px-1 font-heading text-md font-semibold">
        {t('health.family.section')}
      </h2>
      <div className="grid gap-3 md:grid-cols-3">
        <Tile
          icon={<Wallet size={22} aria-hidden />}
          tone="bg-sunken text-ink"
          label={t('health.spend.title')}
          detail={
            spending.data
              ? t('health.family.thisMonth', { amount: formatTaka(spending.data.thisMonth, locale) })
              : undefined
          }
          onClick={() => void navigate({ to: '/app/spending' })}
        />
        <Tile
          icon={<Bell size={22} aria-hidden />}
          tone="bg-sunken text-ink"
          label={t('reminders.title')}
          detail={active === undefined ? undefined : t('health.family.activeReminders', { n: active })}
          onClick={() => void navigate({ to: '/app/reminders' })}
        />
        <Tile
          icon={<Stethoscope size={22} aria-hidden />}
          tone="bg-sunken text-ink"
          label={t('health.dir.title')}
          detail={
            doctors.data && facilities.data
              ? t('health.family.dirCount', { d: doctors.data.length, h: facilities.data.length })
              : undefined
          }
          onClick={() => void navigate({ to: '/app/directory' })}
        />
      </div>
    </section>
  )
}
