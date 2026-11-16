import { ArrowDown, ArrowUp, Check, CircleHelp, TriangleAlert } from 'lucide-react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'

export type Flag = 'high' | 'low' | 'normal' | 'abnormal' | 'unknown'

const INK: Record<Flag, string> = {
  high: 'text-high',
  low: 'text-low',
  normal: 'text-success-ink',
  abnormal: 'text-high',
  unknown: 'text-ink-2',
}
const BG: Record<Flag, string> = {
  high: 'bg-high-bg',
  low: 'bg-low-bg',
  normal: 'bg-success-bg',
  abnormal: 'bg-high-bg',
  unknown: 'bg-sunken',
}
const ICON = {
  high: ArrowUp,
  low: ArrowDown,
  normal: Check,
  abnormal: TriangleAlert,
  unknown: CircleHelp,
} as const

/** Lab flag: text + arrow, never colour alone. `onTint` sits on a tile already tinted by the flag. */
export function FlagPill({
  flag,
  className,
  onTint = false,
}: {
  flag: Flag
  className?: string | undefined
  onTint?: boolean
}) {
  const t = useT()
  const Icon = ICON[flag]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-sm font-semibold',
        INK[flag],
        onTint ? 'bg-surface' : BG[flag],
        className,
      )}
    >
      <Icon size={14} aria-hidden strokeWidth={2.25} />
      {t(`flag.${flag}`)}
    </span>
  )
}
