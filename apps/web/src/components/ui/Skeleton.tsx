import type { CSSProperties, ReactNode } from 'react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'

/** One grey placeholder shape. Combine them into a screen's own loading layout (see components/skeletons). */
export function Skeleton({ className, style }: { className?: string | undefined; style?: CSSProperties }) {
  return <div aria-hidden style={style} className={cn('animate-pulse rounded-input bg-sunken', className)} />
}

/**
 * Wraps a loading layout: announced once as "Loading…", and only faded in after a short delay so a
 * quick answer from the cache never flashes a placeholder.
 */
export function SkeletonFrame({ children, className }: { children: ReactNode; className?: string | undefined }) {
  const t = useT()
  return (
    <div role="status" aria-label={t('state.loading')} aria-busy className={cn('skeleton-in', className)}>
      {children}
    </div>
  )
}

/** Skeleton shaped like a RecordCard, for list loading states. */
export function RecordCardSkeleton() {
  return (
    <div aria-hidden className="flex gap-3 rounded-card border border-line bg-surface p-4">
      <Skeleton className="h-14 w-1 rounded-full" />
      <Skeleton className="size-10 rounded-xl" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  )
}

/** Record cards in a list (or two columns on laptops with `grid`). */
export function ListSkeleton({ rows = 4, grid = false }: { rows?: number; grid?: boolean; label?: string }) {
  return (
    <SkeletonFrame className={grid ? 'grid gap-2 lg:grid-cols-2 lg:gap-3' : 'space-y-3'}>
      {Array.from({ length: rows }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
        <RecordCardSkeleton key={i} />
      ))}
    </SkeletonFrame>
  )
}
