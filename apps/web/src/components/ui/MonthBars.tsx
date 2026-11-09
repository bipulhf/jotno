import { formatTaka, type Locale } from '@jotno/shared/format'
import { useT } from '~/i18n/context'

const MONTHS_BN = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে']
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Monthly spending bars (CSS, no chart library) with a visually hidden table of the same numbers. */
export function MonthBars({ data, locale }: { data: { month: string; total: number }[]; locale: Locale }) {
  const t = useT()
  const max = Math.max(1, ...data.map((d) => d.total))
  const label = (m: string) => (locale === 'bn' ? MONTHS_BN : MONTHS_EN)[Number(m.slice(5, 7)) - 1] ?? m
  return (
    <figure className="space-y-1">
      <div aria-hidden className="flex h-32 items-end gap-1">
        {data.map((d) => (
          <div key={d.month} className="flex h-full min-w-0 flex-1 flex-col justify-end">
            <div
              className={d.total ? 'rounded-t-sm bg-primary' : 'h-0.5 rounded-sm bg-line'}
              style={d.total ? { height: `${Math.max(4, (d.total / max) * 100)}%` } : undefined}
            />
          </div>
        ))}
      </div>
      <div aria-hidden className="flex gap-1">
        {data.map((d, i) => (
          <span
            key={d.month}
            className="min-w-0 flex-1 overflow-visible text-center text-[11px] whitespace-nowrap text-ink-2"
          >
            {data.length <= 6 || i % 2 === (data.length - 1) % 2 ? label(d.month) : ''}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{t('health.spend.byMonth')}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}>
              <th scope="row">{d.month}</th>
              <td>{formatTaka(d.total, locale)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
