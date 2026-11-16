import { RecordCardSkeleton, Skeleton, SkeletonFrame } from '~/components/ui/Skeleton'
import { cn } from '~/lib/cn'

/** Loading layouts for the family app, each shaped like the screen it stands in for. */

const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** The row of member avatars (Home, Records). */
export function MemberStripSkeleton() {
  return (
    <SkeletonFrame className="flex gap-4 overflow-hidden py-1">
      {range(5).map((i) => (
        <div key={i} className="flex w-16 shrink-0 flex-col items-center gap-2">
          <Skeleton className="size-12 rounded-full" />
          <Skeleton className="h-3 w-12" />
        </div>
      ))}
    </SkeletonFrame>
  )
}

/** Record cards; two columns on laptops when `grid`. */
export function RecordListSkeleton({ rows = 4, grid = false }: { rows?: number; grid?: boolean }) {
  return (
    <SkeletonFrame className={grid ? 'grid gap-2 lg:grid-cols-2 lg:gap-3' : 'space-y-2'}>
      {range(rows).map((i) => (
        <RecordCardSkeleton key={i} />
      ))}
    </SkeletonFrame>
  )
}

/** Compact record rows in one rounded group (Records, a member's records, Home's recent). */
export function RecordRowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <SkeletonFrame className="overflow-hidden rounded-[20px] bg-surface">
      {range(rows).map((i) => (
        <div key={i} className="flex items-center gap-3.5 px-4 py-3.5">
          <Skeleton className="size-11 shrink-0 rounded-[14px]" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
          <Skeleton className="h-3 w-10 shrink-0" />
        </div>
      ))}
    </SkeletonFrame>
  )
}

/** A record: the page image beside its details (stacked on phones). */
export function RecordDetailSkeleton({ split = false }: { split?: boolean }) {
  return (
    <SkeletonFrame className={split ? 'contents' : 'space-y-6'}>
      <Skeleton className="h-64 rounded-card lg:h-[520px]" />
      <div className="space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-8 w-24 rounded-full" />
          <Skeleton className="h-8 w-20 rounded-full" />
        </div>
        <div className="space-y-2 rounded-card border border-line bg-surface p-4">
          {range(4).map((i) => (
            <div key={i} className="flex justify-between gap-4 py-1">
              <Skeleton className="h-4 w-1/4" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          ))}
        </div>
        <div className="space-y-2 rounded-card border border-line bg-surface p-4">
          <Skeleton className="h-5 w-1/3" />
          {range(3).map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </div>
    </SkeletonFrame>
  )
}

/** Member cards on the Family page. */
export function FamilyGridSkeleton() {
  return (
    <SkeletonFrame className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      {range(4).map((i) => (
        <div key={i} className="flex flex-col items-center gap-3 rounded-card border border-line bg-surface p-5">
          <Skeleton className="size-14 rounded-full" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </SkeletonFrame>
  )
}

/** A member's profile: avatar, name, chips and the tab bar. */
export function MemberHeaderSkeleton() {
  return (
    <SkeletonFrame className="space-y-5">
      <div className="flex items-center gap-4">
        <Skeleton className="size-[88px] rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-4 w-1/3" />
        </div>
      </div>
      <div className="flex gap-2">
        {range(3).map((i) => (
          <Skeleton key={i} className="h-8 w-24 rounded-full" />
        ))}
      </div>
      <div className="flex gap-2 border-b border-line pb-2">
        {range(5).map((i) => (
          <Skeleton key={i} className="h-9 w-20 rounded-full" />
        ))}
      </div>
      {range(2).map((i) => (
        <RecordCardSkeleton key={i} />
      ))}
    </SkeletonFrame>
  )
}

/** Rows in one bordered list (settings, reminders, sessions, shares, threads, directory, inbox). */
export function RowsSkeleton({
  rows = 3,
  avatar = false,
  heading = false,
  trailing = false,
}: {
  rows?: number
  avatar?: boolean
  heading?: boolean
  trailing?: boolean
}) {
  return (
    <SkeletonFrame className="space-y-3">
      {heading ? <Skeleton className="h-5 w-40" /> : null}
      <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {range(rows).map((i) => (
          <div key={i} className="flex min-h-16 items-center gap-3 px-4 py-3">
            <Skeleton className={cn('shrink-0', avatar ? 'size-10 rounded-full' : 'size-9 rounded-xl')} />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
            {trailing ? <Skeleton className="h-8 w-16 rounded-full" /> : null}
          </div>
        ))}
      </div>
    </SkeletonFrame>
  )
}

/** Grouped lists with a heading each (medicines, tests, vaccines tabs). */
export function GroupedRowsSkeleton({ groups = 2, rows = 2 }: { groups?: number; rows?: number }) {
  return (
    <SkeletonFrame className="space-y-6">
      {range(groups).map((g) => (
        <div key={g} className="space-y-3">
          <Skeleton className="h-5 w-36" />
          <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {range(rows).map((i) => (
              <div key={i} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </SkeletonFrame>
  )
}

/** Ask: the opening suggestions or a conversation's bubbles. */
export function ChatSkeleton() {
  return (
    <SkeletonFrame className="space-y-4">
      <div className="flex items-center gap-3">
        <Skeleton className="size-11 rounded-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <Skeleton className="ml-auto h-12 w-3/5 rounded-3xl" />
      <Skeleton className="h-28 w-4/5 rounded-3xl" />
      <Skeleton className="ml-auto h-12 w-2/5 rounded-3xl" />
    </SkeletonFrame>
  )
}

/** The plan page: current plan card and the usage meters. */
export function PlanSkeleton() {
  return (
    <SkeletonFrame className="space-y-4">
      <div className="space-y-3 rounded-panel border border-line bg-surface p-6">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-4 w-1/2" />
      </div>
      <div className="space-y-4 rounded-card border border-line bg-surface p-4">
        {range(4).map((i) => (
          <div key={i} className="space-y-2">
            <div className="flex justify-between">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-16" />
            </div>
            <Skeleton className="h-2.5 w-full rounded-full" />
          </div>
        ))}
      </div>
    </SkeletonFrame>
  )
}

/** A form: labelled fields and the main button. */
export function FormSkeleton({ fields = 3 }: { fields?: number }) {
  return (
    <SkeletonFrame className="space-y-5">
      {range(fields).map((i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-12 w-full rounded-input" />
        </div>
      ))}
      <Skeleton className="h-12 w-full rounded-full" />
    </SkeletonFrame>
  )
}

/** Spending: this year's total, the month bars and the list below. */
export function SpendingSkeleton() {
  const bars = [40, 65, 30, 80, 55, 70]
  return (
    <SkeletonFrame className="space-y-5">
      <div className="space-y-3 rounded-card border border-line bg-surface p-4">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-9 w-40" />
        <div className="flex h-32 items-end gap-3 pt-2">
          {bars.map((h) => (
            <Skeleton key={h} className="flex-1 rounded-t-lg rounded-b-none" style={{ height: `${h}%` }} />
          ))}
        </div>
      </div>
      <RowsSkeleton rows={3} />
    </SkeletonFrame>
  )
}

/** An emergency card: coloured header band and the fact rows. */
export function EmergencySkeleton() {
  return (
    <SkeletonFrame className="space-y-4">
      <div className="overflow-hidden rounded-card border border-line bg-surface">
        <Skeleton className="h-16 w-full rounded-none" />
        <div className="space-y-3 p-4">
          {range(4).map((i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-3/5" />
            </div>
          ))}
        </div>
      </div>
      <Skeleton className="h-12 w-full rounded-full" />
    </SkeletonFrame>
  )
}

/** The trend chart above a member's test results. */
export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <SkeletonFrame className={cn('space-y-3 rounded-card border border-line bg-surface p-4', className)}>
      <Skeleton className="h-5 w-1/3" />
      <Skeleton className="h-56 w-full" />
    </SkeletonFrame>
  )
}
