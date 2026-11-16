import { formatDate, formatNumber, formatTaka } from '@jotno/shared/format'
import type { RecordDetailDto } from '@jotno/shared/types/records'
import { Card } from '~/components/ui/Card'
import { Chip } from '~/components/ui/Chip'
import { type Flag, FlagPill } from '~/components/ui/FlagPill'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { labTestLabel } from './record-display'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-md font-semibold">{title}</h2>
      {children}
    </section>
  )
}

const TILE_TONE: Record<Flag, string> = {
  high: 'bg-high-bg',
  abnormal: 'bg-high-bg',
  low: 'bg-low-bg',
  normal: 'bg-success-bg',
  unknown: 'bg-sunken',
}

/**
 * Test results as tiles, each tinted by its flag (the flag is also written, never colour alone).
 * Imaging findings take the full row; with an odd count of values the first tile does, so the grid
 * never leaves a hole.
 */
function ResultTiles({ tests }: { tests: RecordDetailDto['tests'] }) {
  const { t, locale } = useI18n()
  const values = tests.filter((x) => !x.imagingFindings)
  const firstWide = values.length % 2 === 1 ? values[0]?.id : undefined
  return (
    <ul className="grid grid-cols-2 gap-2.5">
      {tests.map((x) => {
        const name = labTestLabel(x.testName, x.rawName, locale)
        const range =
          x.refLow !== null || x.refHigh !== null || x.refText
            ? `${t('records.test.range')}: ${
                x.refText ??
                `${[x.refLow, x.refHigh].map((v) => (v === null ? '' : formatNumber(v, locale))).join(' – ')}${x.unitRaw ? ` ${x.unitRaw}` : ''}`
              }`
            : null
        if (x.imagingFindings) {
          return (
            <li key={x.id} className="col-span-2 rounded-[20px] bg-sunken p-4">
              <p className="font-semibold break-words">{name}</p>
              <p className="mt-1 text-sm whitespace-pre-line">{x.imagingFindings}</p>
              {range ? <p className="mt-1 text-sm text-ink-2">{range}</p> : null}
            </li>
          )
        }
        const wide = x.id === firstWide
        return (
          <li
            key={x.id}
            className={cn(
              '@container flex min-w-0 flex-col gap-1 rounded-[20px] p-4 text-ink',
              TILE_TONE[x.flag],
              wide && 'col-span-2',
            )}
          >
            <p className="text-sm font-semibold break-words">{name}</p>
            <p
              className={cn(
                'font-heading leading-tight font-extrabold tracking-tight break-words tabular',
                wide ? 'text-[2.25rem]' : 'text-[1.5rem] @[10rem]:text-[1.875rem]',
              )}
            >
              {x.valueNum !== null ? formatNumber(x.valueNum, locale) : x.valueText}
              {x.unitRaw ? <span className="ml-1 text-sm font-semibold tracking-normal">{x.unitRaw}</span> : null}
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-1">
              {x.flag !== 'unknown' ? <FlagPill flag={x.flag} onTint /> : null}
              {range ? <span className="text-sm text-ink-2">{range}</span> : null}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** "Diagnosis" with its items as tags. */
function Tags({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm text-ink-2">{label}</p>
      <div className="flex flex-wrap gap-2">
        {items.map((x) => (
          <span key={x} className="rounded-full bg-tint px-3 py-1 text-ink">
            {x}
          </span>
        ))}
      </div>
    </div>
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
          <Card className="space-y-3 p-4">
            {d.complaints.length ? <Tags label={t('records.complaints')} items={d.complaints} /> : null}
            {d.diagnoses.length ? <Tags label={t('records.diagnoses')} items={d.diagnoses} /> : null}
          </Card>
        </Section>
      ) : null}
      {r.medicines.length ? (
        <Section title={t('records.medicines')}>
          {/* phones: one card per medicine; tablet and up: a table of name, dose, when and how long */}
          <div className="overflow-hidden rounded-card border border-line bg-surface">
            <div
              aria-hidden
              className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] gap-3 border-b border-line bg-sunken px-4 py-2 text-sm font-medium text-ink-2 md:grid"
            >
              <span>{t('records.medicines')}</span>
              <span>{t('records.med.doseCol')}</span>
              <span>{t('records.med.howLongCol')}</span>
            </div>
            <ul className="divide-y divide-line">
              {r.medicines.map((m) => (
                <li
                  key={m.id}
                  className="space-y-1 p-4 md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] md:items-start md:gap-3 md:space-y-0"
                >
                  <div className="min-w-0">
                    <p className="font-semibold break-words">
                      {m.brand && m.strength ? `${m.brand} ${m.strength}` : m.rawText}
                    </p>
                    {m.generic ? <p className="text-sm text-ink-2">{m.generic}</p> : null}
                    {m.instructions ? <p className="text-sm text-ink-2">{m.instructions}</p> : null}
                  </div>
                  <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink md:flex-col md:gap-0.5">
                    {m.dosePattern ? <span className="tabular font-semibold">{m.dosePattern}</span> : null}
                    {m.timing !== 'none' ? <span>{t(`records.timing.${m.timing}`)}</span> : null}
                  </p>
                  <p className="text-sm text-ink">
                    {m.isContinuing
                      ? t('records.med.continuing')
                      : m.durationDays
                        ? t('records.med.forDays', { n: m.durationDays })
                        : null}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </Section>
      ) : null}
      {r.tests.length ? (
        <Section title={t('records.tests')}>
          <ResultTiles tests={r.tests} />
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
          <div className="flex flex-wrap gap-2">
            {d.advisedTests.map((x) => (
              <span key={x} className="rounded-full bg-tint px-3 py-1 text-ink">
                {x}
              </span>
            ))}
          </div>
        </Section>
      ) : null}
      {d.followUp ? (
        <Section title={t('records.followUp')}>
          <p>
            {[d.followUp.text, d.followUp.dueDate ? formatDate(d.followUp.dueDate, locale) : null]
              .filter(Boolean)
              .join(' · ')}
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
