import { RECORD_ICON, type RecordKind } from './RecordCard'

/** Citation under an AI answer; opens the record preview sheet. */
export function CitationChip({ kind, label, onOpen }: { kind: RecordKind; label: string; onOpen: () => void }) {
  const Icon = RECORD_ICON[kind]
  return (
    <button
      type="button"
      onClick={onOpen}
      className="press inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-input border border-tint-line bg-tint px-3 py-1.5 text-left text-sm font-medium text-primary"
    >
      <Icon size={16} aria-hidden className="shrink-0" />
      <span className="line-clamp-2 break-words">{label}</span>
    </button>
  )
}
