import type { MemberDto } from '@jotno/shared/types/api'
import { Link } from '@tanstack/react-router'
import { ChevronRight, FileText, HeartPulse, TriangleAlert } from 'lucide-react'
import { Chip } from '~/components/ui/Chip'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { MemberTab } from '~/components/ui/MemberTab'
import { useI18n } from '~/i18n/context'
import { memberAge, relationLabel } from './member-meta'

/** First item, plus "+N" when there are more. */
const firstPlus = (names: string[]) => (names.length > 1 ? `${names[0]} +${names.length - 1}` : (names[0] ?? ''))

/**
 * One person on the Family page: who they are, the health facts that matter in a hurry
 * (blood group, allergies, long-term conditions), and shortcuts to their records and emergency card.
 */
export function MemberCard({ m }: { m: MemberDto }) {
  const { t } = useI18n()
  const age = memberAge(m)
  const nameId = `member-${m.id}`
  const allergies = m.allergies.map((a) => a.name)
  const conditions = m.conditions.map((c) => c.name)
  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface">
      <MemberTab colorIndex={m.colorIndex} />
      <Link
        to="/app/family/$memberId"
        params={{ memberId: m.id }}
        className="press flex items-center gap-3 py-4 pr-3 pl-5 hover:bg-sunken/60"
      >
        <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl} size={56} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span id={nameId} className="font-semibold break-words text-ink">
              {m.name}
            </span>
            {m.role === 'owner' || m.role === 'admin' ? (
              <Chip variant="episode">{t(`family.role.${m.role}`)}</Chip>
            ) : null}
          </span>
          <span className="block text-sm text-ink-2">
            {relationLabel(t, m)}
            {age ? ` · ${t(`family.age.${age.key}`, { n: age.n })}` : ''}
          </span>
          <span className="block text-sm text-ink-2">
            {m.hasLogin ? t('family.canLogIn') : t('family.profileOnly')}
          </span>
        </span>
        <ChevronRight size={20} aria-hidden className="shrink-0 text-ink-2" />
      </Link>

      {m.bloodGroup !== 'unknown' || allergies.length || conditions.length ? (
        <ul className="flex flex-wrap gap-1.5 px-5 pb-3" aria-label={t('family.healthFacts')}>
          {m.bloodGroup !== 'unknown' ? (
            <li className="rounded-full bg-high-bg px-2.5 py-0.5 text-sm font-semibold text-high tabular">
              {t('family.bloodPill', { g: m.bloodGroup })}
            </li>
          ) : null}
          {allergies.length ? (
            <li className="inline-flex max-w-full items-center gap-1 rounded-full bg-amber-bg px-2.5 py-0.5 text-sm font-medium text-amber">
              <TriangleAlert size={14} aria-hidden className="shrink-0" />
              <span className="truncate">{t('family.allergyPill', { names: firstPlus(allergies) })}</span>
            </li>
          ) : null}
          {conditions.length ? (
            <li className="max-w-full truncate rounded-full bg-sunken px-2.5 py-0.5 text-sm text-ink">
              {firstPlus(conditions)}
            </li>
          ) : null}
        </ul>
      ) : null}

      <div className="mt-auto grid grid-cols-2 divide-x divide-line border-t border-line text-sm font-medium">
        <Link
          to="/app/records"
          search={{ member: m.id }}
          aria-describedby={nameId}
          className="press flex min-h-12 items-center justify-center gap-2 text-ink hover:bg-sunken"
        >
          <FileText size={18} aria-hidden className="text-ink-2" />
          {t('family.recordsLink')}
        </Link>
        <Link
          to="/app/family/$memberId/emergency"
          params={{ memberId: m.id }}
          aria-describedby={nameId}
          className="press flex min-h-12 items-center justify-center gap-2 text-ink hover:bg-sunken"
        >
          <HeartPulse size={18} aria-hidden className="text-high" />
          {t('family.emergencyLink')}
        </Link>
      </div>
    </article>
  )
}
