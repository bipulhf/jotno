import type { ReactNode } from 'react'

/** Month group with a sticky header ("November 2026" / "নভেম্বর ২০২৬"). */
export function TimelineGroup({
  label,
  children,
  stickyTop = 56,
}: {
  label: string
  children: ReactNode
  stickyTop?: number
}) {
  return (
    <section aria-label={label} className="space-y-2">
      <h2
        style={{ top: stickyTop }}
        className="sticky z-10 -mx-4 bg-bg/95 px-4 py-2 font-heading text-md font-semibold text-ink-2 backdrop-blur-sm"
      >
        {label}
      </h2>
      <div className="space-y-2">{children}</div>
    </section>
  )
}
