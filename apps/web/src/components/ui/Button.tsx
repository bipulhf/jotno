import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '~/lib/cn'
import { Spinner } from './Spinner'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'destructiveOutline'
export type ButtonSize = 'md' | 'sm'

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-pressed active:bg-primary-pressed',
  secondary: 'border-2 border-primary text-primary bg-surface hover:bg-tint active:bg-tint',
  ghost: 'text-primary hover:bg-tint active:bg-tint',
  destructive: 'bg-high text-surface hover:opacity-90 active:opacity-90',
  destructiveOutline: 'border-2 border-high text-high bg-surface hover:bg-high-bg active:bg-high-bg',
}

const SIZE: Record<ButtonSize, string> = {
  md: 'min-h-12 px-5 text-base',
  sm: 'min-h-11 px-4 text-sm',
}

/** Button look for links that act as buttons (e.g. "Review now"). */
export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', block = false): string {
  return cn(
    'press inline-flex items-center justify-center gap-2 rounded-input font-semibold',
    VARIANT[variant],
    SIZE[size],
    block && 'w-full',
  )
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Full width (sticky action bars, sheets). */
  block?: boolean
  loading?: boolean
  /** Label shown while loading, e.g. "Saving…". */
  loadingLabel?: string
  icon?: ReactNode
}

export function Button({
  variant = 'primary',
  size = 'md',
  block,
  loading,
  loadingLabel,
  icon,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'press inline-flex items-center justify-center gap-2 rounded-input font-semibold select-none',
        'disabled:cursor-not-allowed disabled:border-line disabled:bg-sunken disabled:text-ink-3',
        VARIANT[variant],
        SIZE[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner /> : icon}
      <span>{loading && loadingLabel ? loadingLabel : children}</span>
    </button>
  )
}
