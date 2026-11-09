import type { ReactNode } from 'react'
import { cn } from '~/lib/cn'

/** One short sentence + one primary action. */
export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
}: {
  icon?: ReactNode | undefined
  title: string
  body?: string | undefined
  action?: ReactNode | undefined
  className?: string | undefined
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 rounded-card border border-dashed border-line-strong/50 px-6 py-10 text-center',
        className,
      )}
    >
      {icon ? (
        <span className="inline-flex size-14 items-center justify-center rounded-full bg-tint text-primary">
          {icon}
        </span>
      ) : null}
      <h2 className="text-md font-semibold">{title}</h2>
      {body ? <p className="max-w-sm text-ink-2">{body}</p> : null}
      {action ? <div className="mt-2 w-full max-w-xs">{action}</div> : null}
    </div>
  )
}
