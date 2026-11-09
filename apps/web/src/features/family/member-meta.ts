import { ageInMonths, ageInYears, toLocalDate } from '@jotno/shared/dates'
import type { MemberDto } from '@jotno/shared/types/api'

/** "64 y" / "4 mo" style age label key + count, or null. */
export function memberAge(
  m: Pick<MemberDto, 'dob' | 'approxBirthYear'>,
  now = new Date(),
): { key: 'years' | 'months'; n: number } | null {
  const today = toLocalDate(now)
  if (m.dob) {
    const y = ageInYears(m.dob, today)
    return y < 2 ? { key: 'months', n: ageInMonths(m.dob, today) } : { key: 'years', n: y }
  }
  if (m.approxBirthYear) return { key: 'years', n: Number(today.slice(0, 4)) - m.approxBirthYear }
  return null
}
