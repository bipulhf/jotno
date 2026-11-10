import type { ReactNode } from 'react'

/** Small inline status pill (admin lists). */
export function Pill({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'danger' }) {
  return (
    <span
      className={
        tone === 'danger'
          ? 'inline-flex items-center gap-1 rounded-full bg-high-bg px-2 py-0.5 text-xs font-semibold text-high'
          : 'inline-flex items-center gap-1 rounded-full bg-tint px-2 py-0.5 text-xs font-semibold text-primary'
      }
    >
      {children}
    </span>
  )
}
