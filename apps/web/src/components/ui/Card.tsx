import type { HTMLAttributes, Ref } from 'react'
import { cn } from '~/lib/cn'

export type CardTone = 'plain' | 'tinted' | 'warning' | 'danger'

const TONE: Record<CardTone, string> = {
  plain: 'bg-surface border-line',
  tinted: 'bg-tint border-tint-line',
  warning: 'bg-amber-bg border-amber/40',
  danger: 'bg-high-bg border-high/40',
}

export function Card({
  tone = 'plain',
  className,
  ref,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { tone?: CardTone; ref?: Ref<HTMLDivElement> | undefined }) {
  return <div ref={ref} className={cn('rounded-card border', TONE[tone], className)} {...rest} />
}
