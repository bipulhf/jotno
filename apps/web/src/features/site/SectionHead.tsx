import type { ReactNode } from 'react'
import { cn } from '~/lib/cn'

/** Outlined pill label above a section title (sentence case, never all caps). */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex min-h-8 items-center rounded-full border border-current/20 bg-surface/70 px-3.5 text-sm font-semibold text-ink',
        className,
      )}
    >
      {children}
    </span>
  )
}

/** Centred section heading used across the public site. */
export function SectionHead({
  id,
  eyebrow,
  title,
  sub,
  align = 'center',
}: {
  id?: string
  eyebrow?: string
  title: string
  sub?: string
  align?: 'center' | 'start'
}) {
  return (
    <div className={cn('reveal space-y-4', align === 'center' ? 'mx-auto max-w-3xl text-center' : 'max-w-2xl')}>
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <h2
        id={id}
        className="text-[2rem] leading-[1.12] font-semibold tracking-tight text-heading md:text-[3rem] lg:text-[3.5rem]"
      >
        {title}
      </h2>
      {sub ? <p className="text-md text-ink-2 md:text-lg">{sub}</p> : null}
    </div>
  )
}
