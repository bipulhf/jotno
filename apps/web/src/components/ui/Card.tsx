import type { HTMLAttributes, Ref } from 'react'
import { cn } from '~/lib/cn'

export type CardTone =
  | 'plain'
  | 'elevated'
  | 'sunken'
  | 'tinted'
  | 'warning'
  | 'danger'
  | 'lilac'
  | 'sun'
  | 'peach'
  | 'lime'

const TONE: Record<CardTone, string> = {
  plain: 'bg-surface border-line',
  elevated: 'bg-surface border-line/80 shadow-soft',
  sunken: 'bg-sunken border-transparent',
  tinted: 'bg-tint border-tint-line',
  lilac: 'bg-lilac border-transparent text-on-accent',
  sun: 'bg-sun border-transparent text-on-accent',
  peach: 'bg-peach border-transparent text-on-accent',
  lime: 'bg-lime border-transparent text-on-accent',
  warning: 'bg-amber-bg border-amber/40',
  danger: 'bg-high-bg border-high/40',
}

export function Card({
  tone = 'plain',
  className,
  ref,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { tone?: CardTone; ref?: Ref<HTMLDivElement> | undefined }) {
  return <div ref={ref} className={cn('ui-card rounded-card border', TONE[tone], className)} {...rest} />
}
