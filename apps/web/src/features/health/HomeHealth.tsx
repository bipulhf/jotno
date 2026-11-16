import { localizeDigits } from '@jotno/shared/digits'
import { formatDate } from '@jotno/shared/format'
import type { MemberDto } from '@jotno/shared/types/api'
import { Link } from '@tanstack/react-router'
import { CalendarClock, Syringe } from 'lucide-react'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { useI18n } from '~/i18n/context'
import { useComingUp, useMedicines } from './queries'

function CurrentMeds({ member }: { member: MemberDto }) {
  const { t, locale } = useI18n()
  const q = useMedicines(member.id)
  const list = q.data?.current ?? []
  if (!list.length) return null
  return (
    <section aria-labelledby="home-meds" className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 id="home-meds" className="text-md font-semibold">
          {t('health.home.currentMeds', { name: member.name })}
        </h2>
        <Link
          to="/app/family/$memberId"
          params={{ memberId: member.id }}
          search={{ tab: 'medicines' }}
          className="press inline-flex min-h-11 items-center px-2 text-sm font-semibold text-primary"
        >
          {t('health.seeAll')}
        </Link>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {list.slice(0, 4).map((m) => (
          <li key={m.id} className="px-4 py-3">
            <p className="font-semibold">{m.name}</p>
            <p className="text-sm text-ink-2">
              {[
                m.dosePattern ? localizeDigits(m.dosePattern, locale) : null,
                m.timing !== 'none' ? t(`records.timing.${m.timing}`) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ComingUp({ members }: { members: Map<string, MemberDto> }) {
  const { t, locale } = useI18n()
  const q = useComingUp()
  const items = (q.data?.items ?? []).filter((i) => members.has(i.memberId))
  if (!items.length) return null
  return (
    <section aria-labelledby="home-coming" className="space-y-2">
      <h2 id="home-coming" className="text-md font-semibold">
        {t('health.home.comingUp')}
      </h2>
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {items.slice(0, 5).map((i) => {
          const m = members.get(i.memberId)
          const text =
            i.kind === 'vaccine'
              ? `${locale === 'bn' ? i.label.bn : i.label.en}${i.status === 'overdue' ? ` · ${t('health.vax.status.overdue')}` : ''}`
              : i.text || t('health.home.followUp')
          const body = (
            <>
              {i.kind === 'vaccine' ? (
                <Syringe size={20} aria-hidden className="shrink-0 text-primary" />
              ) : (
                <CalendarClock size={20} aria-hidden className="shrink-0 text-primary" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{text}</span>
                <span className="block text-sm text-ink-2">{formatDate(i.date, locale)}</span>
              </span>
              {m ? <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl} size={32} /> : null}
            </>
          )
          return (
            <li key={`${i.kind}-${i.memberId}-${i.date}-${text}`}>
              {i.kind === 'vaccine' ? (
                <Link
                  to="/app/family/$memberId"
                  params={{ memberId: i.memberId }}
                  search={{ tab: 'vaccines' }}
                  className="press flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-sunken"
                >
                  {body}
                </Link>
              ) : (
                <Link
                  to="/app/records/$recordId"
                  params={{ recordId: i.recordId }}
                  className="press flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-sunken"
                >
                  {body}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Home (02 §6.2 item 6): current medicines (when one member is picked) and coming up. Today's
 * reminders and spending are Home tiles. */
export function HomeHealth({ member, members }: { member: string | null; members: Map<string, MemberDto> }) {
  const m = member ? members.get(member) : undefined
  const scopedMembers = m ? new Map([[m.id, m]]) : members
  return (
    <>
      {m ? <CurrentMeds member={m} /> : null}
      <ComingUp members={scopedMembers} />
    </>
  )
}
