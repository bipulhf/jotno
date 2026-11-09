import { cn } from '~/lib/cn'
import { isDashedTab, memberColorStyle } from '~/lib/member-color'

/** The 4-px coloured left edge that marks whose record this is (dashed for members 9–15). */
export function MemberTab({ colorIndex, className }: { colorIndex: number; className?: string | undefined }) {
  return (
    <span
      aria-hidden
      style={memberColorStyle(colorIndex)}
      className={cn(
        'absolute inset-y-0 left-0 w-1 rounded-l-card',
        isDashedTab(colorIndex)
          ? 'bg-[repeating-linear-gradient(to_bottom,var(--m-tab)_0_6px,transparent_6px_10px)]'
          : 'bg-[var(--m-tab)]',
        className,
      )}
    />
  )
}
