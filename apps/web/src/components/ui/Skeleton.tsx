import { cn } from '~/lib/cn'

export function Skeleton({ className }: { className?: string | undefined }) {
  return <div aria-hidden className={cn('animate-pulse rounded-input bg-sunken', className)} />
}

/** Skeleton shaped like a RecordCard, for list loading states. */
export function RecordCardSkeleton() {
  return (
    <div aria-hidden className="flex gap-3 rounded-card border border-line bg-surface p-4">
      <Skeleton className="h-14 w-1 rounded-full" />
      <Skeleton className="size-10 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  )
}

export function ListSkeleton({ rows = 4, label }: { rows?: number; label: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
        <RecordCardSkeleton key={i} />
      ))}
    </div>
  )
}
