import { Lock } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '~/lib/cn'
import { RECORD_ICON, type RecordKind } from './RecordCard'

/** One soft colour per kind of paper, so a list can be scanned by shape and colour before reading. */
export const RECORD_TONE: Record<RecordKind, string> = {
  prescription: 'bg-lilac/70 text-on-accent',
  test_report: 'bg-lime text-on-accent',
  imaging: 'bg-sky text-on-accent',
  bill: 'bg-peach/30 text-on-accent',
  pharmacy_entry: 'bg-sun/70 text-on-accent',
  vaccination: 'bg-success-bg text-success-ink',
  other: 'bg-sunken text-ink-2',
}

/** A white, rounded group of rows with dividers inset past the icon (app-style list). */
export function RecordRowList({ children, className }: { children: ReactNode; className?: string | undefined }) {
  return (
    <ul
      className={cn(
        'record-row-list overflow-hidden rounded-2xl border border-line bg-surface [&>li]:relative',
        "[&>li+li]:before:absolute [&>li+li]:before:top-0 [&>li+li]:before:right-0 [&>li+li]:before:left-[68px] [&>li+li]:before:h-px [&>li+li]:before:bg-line [&>li+li]:before:content-['']",
        className,
      )}
    >
      {children}
    </ul>
  )
}

/** Class for the link or button that wraps a RecordRow inside a RecordRowList. */
export function recordRowClass(selected = false): string {
  return cn(
    'record-row-link press flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors',
    selected ? 'bg-ink/6' : 'hover:bg-sunken',
  )
}

export type RecordRowProps = {
  kind: RecordKind
  title: string
  /** "Ammu · Test report" */
  sub: string
  /** "28 Oct" — the month is the group's heading. */
  date: string
  privateLabel?: string | null
  needsCheckLabel?: string | null
}

/** Icon tile, title, who/what, date. Wrap in a link with recordRowClass(). */
export function RecordRow({ kind, title, sub, date, privateLabel, needsCheckLabel }: RecordRowProps) {
  const Icon = RECORD_ICON[kind]
  return (
    <>
      <span
        data-kind={kind}
        className={cn(
          'record-type-icon inline-flex size-10 shrink-0 items-center justify-center rounded-xl',
          RECORD_TONE[kind],
        )}
      >
        <Icon size={20} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-semibold text-ink">{title}</span>
          {privateLabel ? (
            <span className="inline-flex shrink-0 text-ink-2">
              <Lock size={14} aria-hidden />
              <span className="sr-only">{privateLabel}</span>
            </span>
          ) : null}
        </span>
        <span className="truncate text-sm text-ink-2">{sub}</span>
        {needsCheckLabel ? (
          <span className="mt-0.5 self-start rounded-full bg-amber-bg px-2 py-0.5 text-xs font-semibold text-amber">
            {needsCheckLabel}
          </span>
        ) : null}
      </span>
      <span className="shrink-0 self-start pt-0.5 text-sm text-ink-2 tabular">{date}</span>
    </>
  )
}
