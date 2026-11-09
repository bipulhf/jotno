import { formatDate, formatNumber, formatTaka } from '@jotno/shared/format'
import type { RecordDetailDto } from '@jotno/shared/types/records'
import { Card } from '~/components/ui/Card'
import { Chip } from '~/components/ui/Chip'
import { FlagPill } from '~/components/ui/FlagPill'
import { useI18n } from '~/i18n/context'
import { labTestLabel } from './record-display'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-md font-semibold">{title}</h2>
      {children}
    </section>
  )
}

/** Type-specific content of a record (medicines, tests, bill, vaccination, notes). */
export function RecordSections({ r }: { r: RecordDetailDto }) {
  const { t, locale } = useI18n()
  const d = r.details
  return (
    <div className="space-y-6">
      {r.reason ? (
        <Section title={t('records.pharmacy.reason')}>
          <p>{r.reason}</p>
        </Section>
      ) : null}
      {d.complaints.length || d.diagnoses.length ? (
        <Section title={t('records.clinical')}>
          <Card className="space-y-2 p-4">
            {d.complaints.length ? (
              <p>
                <span className="font-medium">{t('records.complaints')}: </span>
                {d.complaints.join(', ')}
              </p>
            ) : null}
            {d.diagnoses.length ? (
              <p>
                <span className="font-medium">{t('records.diagnoses')}: </span>
                {d.diagnoses.join(', ')}
              </p>
            ) : null}
          </Card>
        </Section>
      ) : null}
      {r.medicines.length ? (
        <Section title={t('records.medicines')}>
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {r.medicines.map((m) => (
              <li key={m.id} className="space-y-1 p-4">
                <p className="font-semibold break-words">
                  {m.brand && m.strength ? `${m.brand} ${m.strength}` : m.rawText}
                </p>
                {m.generic ? <p className="text-sm text-ink-2">{m.generic}</p> : null}
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink">
                  {m.dosePattern ? <span className="tabular font-semibold">{m.dosePattern}</span> : null}
                  {m.timing !== 'none' ? <span>{t(`records.timing.${m.timing}`)}</span> : null}
                  {m.isContinuing ? (
                    <span>{t('records.med.continuing')}</span>
                  ) : m.durationDays ? (
                    <span>{t('records.med.forDays', { n: m.durationDays })}</span>
                  ) : null}
                </p>
                {m.instructions ? <p className="text-sm text-ink-2">{m.instructions}</p> : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      {r.tests.length ? (
        <Section title={t('records.tests')}>
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {r.tests.map((x) => (
              <li key={x.id} className="flex items-start gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold break-words">{labTestLabel(x.testName, x.rawName, locale)}</p>
                  {x.imagingFindings ? <p className="mt-1 text-sm whitespace-pre-line">{x.imagingFindings}</p> : null}
                  {x.refLow !== null || x.refHigh !== null || x.refText ? (
                    <p className="text-sm text-ink-2">
                      {t('records.test.range')}:{' '}
                      {x.refText ??
                        `${[x.refLow, x.refHigh].map((v) => (v === null ? '' : formatNumber(v, locale))).join(' – ')}${x.unitRaw ? ` ${x.unitRaw}` : ''}`}
                    </p>
                  ) : null}
                </div>
                {x.imagingFindings ? null : (
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="tabular font-semibold">
                      {x.valueNum !== null ? formatNumber(x.valueNum, locale) : x.valueText} {x.unitRaw ?? ''}
                    </span>
                    {x.flag !== 'unknown' ? <FlagPill flag={x.flag} /> : null}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      {r.bill ? (
        <Section title={t('records.bill.title')}>
          <Card className="p-4">
            <ul className="space-y-2">
              {r.bill.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-3">
                  <span className="min-w-0 break-words">{i.description}</span>
                  <span className="shrink-0 tabular">{formatTaka(i.amount, locale)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex justify-between border-t border-line pt-3 font-semibold">
              <span>{t('records.bill.total')}</span>
              <span className="tabular">{formatTaka(r.bill.total, locale)}</span>
            </p>
            {r.bill.claimStatus !== 'none' ? (
              <p className="mt-3">
                <Chip variant="info">
                  {t(`records.claimStatus.${r.bill.claimStatus}`)}
                  {r.bill.reimbursedAmount ? ` · ${formatTaka(r.bill.reimbursedAmount, locale)}` : ''}
                </Chip>
              </p>
            ) : null}
          </Card>
        </Section>
      ) : null}
      {r.vaccination ? (
        <Section title={t('recordType.vaccination')}>
          <Card className="space-y-1 p-4">
            <p className="font-semibold">
              {r.vaccination.vaccineName} · {t('records.vaccine.doseN', { n: r.vaccination.doseNumber })}
            </p>
            <p className="text-sm text-ink-2">{formatDate(r.vaccination.givenOn, locale)}</p>
            {r.vaccination.place ? <p className="text-sm">{r.vaccination.place}</p> : null}
            {r.vaccination.nextDueOn ? (
              <p className="text-sm">
                {t('records.vaccine.nextOn', { date: formatDate(r.vaccination.nextDueOn, locale) })}
              </p>
            ) : null}
          </Card>
        </Section>
      ) : null}
      {d.advisedTests.length ? (
        <Section title={t('records.advisedTests')}>
          <p>{d.advisedTests.join(', ')}</p>
        </Section>
      ) : null}
      {d.followUp ? (
        <Section title={t('records.followUp')}>
          <p>
            {d.followUp.text}
            {d.followUp.dueDate ? ` · ${formatDate(d.followUp.dueDate, locale)}` : ''}
          </p>
        </Section>
      ) : null}
      {d.summary ? (
        <Section title={t('records.summary')}>
          <p className="whitespace-pre-line">{d.summary}</p>
        </Section>
      ) : null}
      {r.notes ? (
        <Section title={t('records.notes')}>
          <p className="whitespace-pre-line">{r.notes}</p>
        </Section>
      ) : null}
    </div>
  )
}
