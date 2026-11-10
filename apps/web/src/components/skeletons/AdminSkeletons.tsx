import { Skeleton, SkeletonFrame } from '~/components/ui/Skeleton'

/** Loading layouts for the platform admin panel. */

const range = (n: number) => Array.from({ length: n }, (_, i) => i)

function Tile() {
  return (
    <div className="space-y-3 rounded-card border border-line bg-surface p-4">
      <Skeleton className="h-3 w-2/3" />
      <Skeleton className="h-7 w-1/3" />
    </div>
  )
}

/** Stat tiles (dashboard, analytics sections). */
export function AdminTilesSkeleton({ tiles = 8 }: { tiles?: number }) {
  return (
    <SkeletonFrame className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {range(tiles).map((i) => (
        <Tile key={i} />
      ))}
    </SkeletonFrame>
  )
}

/** A list: stacked cards on phones, a table from laptop width. */
export function AdminTableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <SkeletonFrame>
      <div className="space-y-2 lg:hidden">
        {range(rows).map((i) => (
          <div key={i} className="space-y-2 rounded-card border border-line bg-surface p-4">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        ))}
      </div>
      <div className="hidden overflow-hidden rounded-card border border-line bg-surface lg:block">
        <div className="flex gap-6 border-b border-line bg-sunken px-4 py-3">
          {range(cols).map((c) => (
            <Skeleton key={c} className="h-3 flex-1 bg-line" />
          ))}
        </div>
        {range(rows).map((i) => (
          <div key={i} className="flex gap-6 border-b border-line px-4 py-4 last:border-0">
            {range(cols).map((c) => (
              <Skeleton key={c} className="h-4 flex-1" />
            ))}
          </div>
        ))}
      </div>
    </SkeletonFrame>
  )
}

/** Analytics: per section a heading, tiles and two charts. */
export function AnalyticsSkeleton() {
  return (
    <SkeletonFrame className="space-y-8">
      {range(2).map((s) => (
        <div key={s} className="space-y-3">
          <Skeleton className="h-6 w-40" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {range(4).map((i) => (
              <Tile key={i} />
            ))}
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {range(2).map((i) => (
              <div key={i} className="space-y-3 rounded-card border border-line bg-surface p-4">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-40 w-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </SkeletonFrame>
  )
}

/** A family or user page: header card, facts and a list. */
export function AdminDetailSkeleton() {
  return (
    <SkeletonFrame className="space-y-4">
      <div className="space-y-3 rounded-card border border-line bg-surface p-5">
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-4 w-1/2" />
        <div className="flex flex-wrap gap-2 pt-1">
          {range(3).map((i) => (
            <Skeleton key={i} className="h-10 w-32 rounded-full" />
          ))}
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {range(4).map((i) => (
          <Tile key={i} />
        ))}
      </div>
      <AdminTableSkeleton rows={3} cols={4} />
    </SkeletonFrame>
  )
}
