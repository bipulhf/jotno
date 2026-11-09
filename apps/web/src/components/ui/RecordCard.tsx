import { FileText, FlaskConical, type LucideIcon, Pill, Receipt, Scan, ShoppingBag, Syringe } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '~/lib/cn'
import { Chip } from './Chip'
import { MemberAvatar } from './MemberAvatar'
import { MemberTab } from './MemberTab'

export type RecordKind =
  | 'prescription'
  | 'test_report'
  | 'imaging'
  | 'bill'
  | 'pharmacy_entry'
  | 'vaccination'
  | 'other'

export const RECORD_ICON: Record<RecordKind, LucideIcon> = {
  prescription: Pill,
  test_report: FlaskConical,
  imaging: Scan,
  bill: Receipt,
  pharmacy_entry: ShoppingBag,
  vaccination: Syringe,
  other: FileText,
}

export type RecordCardProps = {
  kind: RecordKind
  title: string
  dateLabel: string
  memberName: string
  colorIndex: number
  meta?: string | null
  episode?: string | null
  privateLabel?: string | null
  needsCheckLabel?: string | null
  thumbnailUrl?: string | null
  variant?: 'full' | 'compact'
  trailing?: ReactNode
  /** Matching text from search, already highlighted. */
  snippet?: ReactNode
  className?: string | undefined
}

/** A record row with the member's coloured tab. Wrap in a link/button for navigation. */
export function RecordCard({
  kind,
  title,
  dateLabel,
  memberName,
  colorIndex,
  meta,
  episode,
  privateLabel,
  needsCheckLabel,
  thumbnailUrl,
  variant = 'full',
  trailing,
  snippet,
  className,
}: RecordCardProps) {
  const Icon = RECORD_ICON[kind]
  const compact = variant === 'compact'
  return (
    <div
      className={cn(
        'relative flex items-start gap-3 overflow-hidden rounded-card border border-line bg-surface',
        compact ? 'py-3 pr-3 pl-4' : 'p-4 pl-5',
        className,
      )}
    >
      <MemberTab colorIndex={colorIndex} />
      <div className="relative shrink-0">
        {thumbnailUrl && !compact ? (
          <img
            src={thumbnailUrl}
            alt=""
            loading="lazy"
            className="size-14 rounded-input border border-line object-cover"
          />
        ) : (
          <span className="inline-flex size-10 items-center justify-center rounded-input bg-tint text-primary">
            <Icon size={20} aria-hidden />
          </span>
        )}
        <MemberAvatar
          name={memberName}
          colorIndex={colorIndex}
          size={24}
          className="absolute -right-1.5 -bottom-1.5 ring-2 ring-surface"
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-semibold text-ink">{title}</p>
        <p className="text-sm text-ink-2">
          <span>{memberName}</span>
          <span aria-hidden> · </span>
          <span className="tabular">{dateLabel}</span>
        </p>
        {meta && !compact ? <p className="line-clamp-1 text-sm text-ink-2">{meta}</p> : null}
        {snippet ? <p className="mt-1 line-clamp-2 text-sm break-words text-ink">{snippet}</p> : null}
        {(episode || privateLabel || needsCheckLabel) && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {needsCheckLabel ? <Chip variant="needsCheck">{needsCheckLabel}</Chip> : null}
            {episode ? <Chip variant="episode">{episode}</Chip> : null}
            {privateLabel ? <Chip variant="private">{privateLabel}</Chip> : null}
          </div>
        )}
      </div>
      {trailing}
    </div>
  )
}
