import { formatDate } from '@jotno/shared/format'
import type { MemberDto } from '@jotno/shared/types/api'
import type { RecordDetailDto } from '@jotno/shared/types/records'
import { Button } from '~/components/ui/Button'
import { IconButton } from '~/components/ui/IconButton'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import type { MenuItem } from '~/components/ui/OverflowMenu'
import { RECORD_ICON } from '~/components/ui/RecordCard'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'

/** "Test report · 28 Oct 2026" with the kind's icon, above the record's title. */
export function RecordKicker({ r }: { r: RecordDetailDto }) {
  const { t, locale } = useI18n()
  const Icon = RECORD_ICON[r.isImaging ? 'imaging' : r.type]
  return (
    <>
      <Icon size={16} aria-hidden className="shrink-0" />
      <span className="truncate">
        {t(`recordType.${r.type}`)} · {r.recordDate ? formatDate(r.recordDate, locale) : t('records.noDate')}
      </span>
    </>
  )
}

/** Whose paper it is, with the result count when there are flagged values. */
export function RecordWho({ r, member }: { r: RecordDetailDto; member: MemberDto | undefined }) {
  const t = useI18n().t
  const flagged = r.tests.filter((x) => x.flag === 'high' || x.flag === 'low' || x.flag === 'abnormal').length
  if (!member) return null
  return (
    <p className="flex items-center gap-2 text-ink-2">
      <MemberAvatar name={member.name} colorIndex={member.colorIndex} photoUrl={member.photoUrl} size={24} />
      <span className="min-w-0 truncate">
        <span className="font-semibold text-ink">{member.name}</span>
        {r.tests.length ? <> · {t('records.resultCount', { n: r.tests.length })}</> : null}
        {flagged ? (
          <span className="font-semibold text-high"> · {t('records.flaggedCount', { n: flagged })}</span>
        ) : null}
      </span>
    </p>
  )
}

/**
 * The record's main actions in a row (tablets, laptops, the side pane). Ask about it is marigold;
 * the rest are quiet. Phones get RecordActionBar at the bottom instead.
 */
export function RecordActions({ quick, className }: { quick: MenuItem[]; className?: string | undefined }) {
  if (!quick.length) return null
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {quick.map((a, i) => (
        <Button
          key={a.key}
          variant={a.key === 'ask' ? 'cta' : i === 0 ? 'primary' : 'secondary'}
          size="sm"
          icon={a.icon}
          onClick={a.onSelect}
        >
          {a.label}
        </Button>
      ))}
    </div>
  )
}

/** Phones: the first action full width at the thumb, the next two as round buttons beside it. */
export function RecordActionBar({ quick }: { quick: MenuItem[] }) {
  const [main, ...rest] = quick
  if (!main) return null
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-line/70 bg-surface/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden">
      <Button
        variant={main.key === 'ask' ? 'cta' : 'primary'}
        className="min-w-0 flex-1"
        icon={main.icon}
        onClick={main.onSelect}
      >
        <span className="truncate">{main.label}</span>
      </Button>
      {rest.slice(0, 2).map((a) => (
        <IconButton key={a.key} label={a.label} icon={a.icon} onClick={a.onSelect} className="bg-sunken" />
      ))}
    </div>
  )
}
