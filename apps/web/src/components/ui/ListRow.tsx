import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '~/lib/cn'

type RowContent = {
  icon?: ReactNode | undefined
  label: string
  value?: ReactNode | undefined
  description?: string | undefined
  tone?: 'default' | 'danger' | undefined
  chevron?: boolean | undefined
}

function Inner({ icon, label, value, description, tone = 'default', chevron = true }: RowContent) {
  return (
    <>
      {icon ? <span className={cn('shrink-0', tone === 'danger' ? 'text-high' : 'text-primary')}>{icon}</span> : null}
      <span className="min-w-0 flex-1 text-left">
        <span className={cn('block font-medium', tone === 'danger' ? 'text-high' : 'text-ink')}>{label}</span>
        {description ? <span className="block text-sm text-ink-2">{description}</span> : null}
      </span>
      {value !== undefined ? <span className="shrink-0 text-ink-2">{value}</span> : null}
      {chevron ? <ChevronRight size={20} aria-hidden className="shrink-0 text-ink-3" /> : null}
    </>
  )
}

const rowClass =
  'press flex min-h-14 w-full items-center gap-3 px-4 py-2 transition-colors hover:bg-sunken active:bg-sunken'

/** Grouped list row (settings style, 56 px). */
export function ListRowButton({
  onClick,
  disabled,
  ...content
}: RowContent & { onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className={cn(rowClass, 'disabled:opacity-50')} onClick={onClick} disabled={disabled}>
      <Inner {...content} />
    </button>
  )
}

export function ListRowStatic(content: RowContent) {
  return (
    <div className="flex min-h-14 w-full items-center gap-3 px-4 py-2">
      <Inner {...content} chevron={false} />
    </div>
  )
}

export function ListGroup({
  title,
  children,
  className,
}: {
  title?: string
  children: ReactNode
  className?: string | undefined
}) {
  return (
    <section className={cn('space-y-2', className)}>
      {title ? <h2 className="px-1 font-heading text-md font-semibold text-ink-2">{title}</h2> : null}
      <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">{children}</div>
    </section>
  )
}

export { Inner as ListRowInner, rowClass as listRowClass }
