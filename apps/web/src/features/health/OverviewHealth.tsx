import { localizeDigits } from '@jotno/shared/digits'
import { formatDate } from '@jotno/shared/format'
import { Link } from '@tanstack/react-router'
import { FlagPill } from '~/components/ui/FlagPill'
import { useI18n } from '~/i18n/context'
import { labTestLabel } from '../records/record-display'
import { useMedicines, useMemberTests } from './queries'

type Flag = 'high' | 'low' | 'abnormal'

/** Overview: current medicines and latest out-of-range results (02 §6.9). */
export function OverviewHealth({ memberId }: { memberId: string }) {
  const { t, locale } = useI18n()
  const meds = useMedicines(memberId)
  const tests = useMemberTests(memberId)
  const abnormal = (tests.data ?? [])
    .filter((x) => x.latest && ['high', 'low', 'abnormal'].includes(x.latest.flag))
    .slice(0, 4)
  const current = meds.data?.current ?? []
  if (!current.length && !abnormal.length) return null
  return (
    <div className="space-y-5">
      {current.length ? (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-md font-semibold">{t('health.med.current')}</h2>
            <Link
              to="/app/family/$memberId"
              params={{ memberId }}
              search={{ tab: 'medicines' }}
              className="press inline-flex min-h-11 items-center px-2 text-sm font-semibold text-primary"
            >
              {t('health.seeAll')}
            </Link>
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {current.slice(0, 5).map((m) => (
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
      ) : null}
      {abnormal.length ? (
        <section className="space-y-2">
          <h2 className="text-md font-semibold">{t('health.tests.abnormal')}</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {abnormal.map((x) => (
              <li key={x.key}>
                <Link
                  to="/app/family/$memberId/tests/$testKey"
                  params={{ memberId, testKey: x.key }}
                  className="press block min-h-14 px-4 py-2.5 hover:bg-sunken"
                >
                  {/* name on its own line: long test names never break mid-word beside the value (320 px) */}
                  <span className="block font-semibold break-words">
                    {labTestLabel(x.nameBn ? { en: x.name, bn: x.nameBn } : null, x.name, locale)}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-sm text-ink-2">{x.latest ? formatDate(x.latest.date, locale) : ''}</span>
                    <span className="tabular font-semibold">
                      {x.latest ? localizeDigits(x.latest.valueText, locale) : ''} {x.latest?.unit ?? ''}
                    </span>
                    {x.latest ? <FlagPill flag={x.latest.flag as Flag} /> : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
