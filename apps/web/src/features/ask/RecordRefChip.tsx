import { formatDate } from '@jotno/shared/format'
import type { ChatRefDto } from '@jotno/shared/types/chat'
import { X } from 'lucide-react'
import { RECORD_ICON, type RecordKind } from '~/components/ui/RecordCard'
import { useI18n } from '~/i18n/context'

const KINDS = Object.keys(RECORD_ICON)

/** "Rahim · 12 Nov" — the icon shows the type, so name and date tell records apart. */
export function useRefLabel() {
  const { t, locale } = useI18n()
  return (r: ChatRefDto) =>
    [r.memberName, r.recordDate ? formatDate(r.recordDate, locale, 'short') : t(`recordType.${r.recordType}`)]
      .filter(Boolean)
      .join(' · ')
}

/** A record attached to a question: opens it, and in the composer can be taken off again. */
export function RecordRefChip({
  value,
  onOpen,
  onRemove,
}: {
  value: ChatRefDto
  onOpen: () => void
  onRemove?: (() => void) | undefined
}) {
  const { t } = useI18n()
  const label = useRefLabel()(value)
  const Icon = RECORD_ICON[(KINDS.includes(value.recordType) ? value.recordType : 'other') as RecordKind]
  const type = t(`recordType.${value.recordType}`)
  return (
    <span className="inline-flex max-w-full items-center rounded-input border border-tint-line bg-tint text-sm font-medium text-primary">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${type}: ${label}`}
        className="press inline-flex min-h-10 min-w-0 items-center gap-1.5 py-1 pr-2 pl-3 text-left"
      >
        <Icon size={16} aria-hidden className="shrink-0" />
        <span className="truncate">{label}</span>
      </button>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={t('ask.removeRef', { name: label })}
          className="press inline-flex size-10 shrink-0 items-center justify-center rounded-input text-ink-2 hover:text-ink"
        >
          <X size={16} aria-hidden />
        </button>
      ) : null}
    </span>
  )
}
