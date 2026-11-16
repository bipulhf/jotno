import { formatDate, type Locale } from '@jotno/shared/format'
import type { MemberDto } from '@jotno/shared/types/api'
import type { RecordSummaryDto } from '@jotno/shared/types/records'
import type { RecordCardProps, RecordKind } from '~/components/ui/RecordCard'
import type { RecordRowProps } from '~/components/ui/RecordRow'
import { fileSrc } from '~/lib/record-queries'

/** "Prescription · Dr. Rahman · Medicine" — type word localised, stored title appended. */
export function recordTitle(r: Pick<RecordSummaryDto, 'type' | 'title'>, t: (k: string) => string): string {
  const type = t(`recordType.${r.type}`)
  return r.title ? `${type} · ${r.title}` : type
}

export function recordCardProps(
  r: RecordSummaryDto,
  member: MemberDto | undefined,
  t: (k: string) => string,
  locale: Locale,
): RecordCardProps {
  return {
    kind: (r.isImaging ? 'imaging' : r.type) as RecordKind,
    title: recordTitle(r, t),
    dateLabel: r.recordDate ? formatDate(r.recordDate, locale) : t('records.noDate'),
    memberName: member?.name ?? '',
    colorIndex: member?.colorIndex ?? 0,
    meta: [r.doctorName, r.facilityName].filter(Boolean).join(' · ') || null,
    episode: r.episode?.title ?? null,
    privateLabel: r.visibility === 'private' ? t('member.private') : null,
    needsCheckLabel: null,
    thumbnailUrl: r.thumbFileId ? fileSrc(r.thumbFileId, 'thumb') : null,
  }
}

/** What a person calls the paper: its own title, else the doctor or place, else its kind. */
export function recordName(
  r: { type: string; title: string | null; doctor?: string | null | undefined; facility?: string | null | undefined },
  t: (k: string) => string,
): string {
  return r.title || r.doctor || r.facility || t(`recordType.${r.type}`)
}

/** A compact list row: the paper's own title first, then who and what kind. */
export function recordRowProps(
  r: RecordSummaryDto,
  member: MemberDto | undefined,
  t: (k: string) => string,
  locale: Locale,
): RecordRowProps {
  const type = t(`recordType.${r.type}`)
  const name = recordName({ type: r.type, title: r.title, doctor: r.doctorName, facility: r.facilityName }, t)
  return {
    kind: (r.isImaging ? 'imaging' : r.type) as RecordKind,
    title: name,
    sub: [member?.name, name === type ? null : type, r.episode?.title].filter(Boolean).join(' · '),
    date: r.recordDate ? formatDate(r.recordDate, locale, 'dayMonth') : t('records.noDate'),
    privateLabel: r.visibility === 'private' ? t('member.private') : null,
  }
}

/** Group by month for the timeline ("November 2026"). */
export function groupByMonth<T extends { recordDate: string | null }>(
  items: T[],
  locale: Locale,
  undatedLabel: string,
): { key: string; label: string; items: T[] }[] {
  const out: { key: string; label: string; items: T[] }[] = []
  for (const it of items) {
    const key = it.recordDate?.slice(0, 7) ?? 'none'
    let g = out[out.length - 1]
    if (!g || g.key !== key) {
      g = { key, label: it.recordDate ? formatDate(it.recordDate, locale, 'monthYear') : undatedLabel, items: [] }
      out.push(g)
    }
    g.items.push(it)
  }
  return out
}

/** Lab test label: Bangla name in the Bangla UI, except pure abbreviations (HbA1c, eGFR, TSH) that reports print in English. */
export function labTestLabel(names: { en: string; bn: string } | null, raw: string, locale: Locale): string {
  if (!names) return raw
  if (locale === 'en') return names.en
  const isAbbrev = /^[A-Za-z0-9]{2,8}$/.test(names.en) && (names.en.match(/[A-Z]/g)?.length ?? 0) >= 2
  return isAbbrev ? names.en : names.bn
}
