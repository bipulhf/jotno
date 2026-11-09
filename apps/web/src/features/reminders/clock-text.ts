import { localizeDigits } from '@jotno/shared/digits'
import { banglaDayPeriod } from '@jotno/shared/format'

/** "সকাল ৮:০০" / "8:00 AM" in Asia/Dhaka. */
export function clockText(at: Date, locale: 'bn' | 'en'): string {
  const local = new Date(at.getTime() + 6 * 3_600_000)
  const h = local.getUTCHours()
  const m = String(local.getUTCMinutes()).padStart(2, '0')
  if (locale === 'bn') return `${banglaDayPeriod(h)} ${localizeDigits(`${h % 12 || 12}:${m}`, 'bn')}`
  return `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`
}
