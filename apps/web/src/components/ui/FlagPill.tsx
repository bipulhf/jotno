import { ArrowDown, ArrowUp, Check, CircleHelp, TriangleAlert } from 'lucide-react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'

export type Flag = 'high' | 'low' | 'normal' | 'abnormal' | 'unknown'

const STYLE: Record<Flag, string> = {
  high: 'bg-high-bg text-high',
  low: 'bg-low-bg text-low',
  normal: 'bg-success-bg text-success-ink',
  abnormal: 'bg-high-bg text-high',
  unknown: 'bg-sunken text-ink-2',
}
const ICON = {
  high: ArrowUp,
  low: ArrowDown,
  normal: Check,
  abnormal: TriangleAlert,
  unknown: CircleHelp,
} as const

/** Lab flag: text + arrow, never colour alone. */
export function FlagPill({ flag, className }: { flag: Flag; className?: string | undefined }) {
  const t = useT()
  const Icon = ICON[flag]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-sm font-semibold',
        STYLE[flag],
        className,
      )}
    >
      <Icon size={14} aria-hidden strokeWidth={2.25} />
      {t(`flag.${flag}`)}
    </span>
  )
}
