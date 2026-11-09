import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '~/lib/cn'

export type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Required accessible name in the current language. */
  label: string
  icon: ReactNode
  tone?: 'default' | 'primary' | 'onDark'
}

const TONE = {
  default: 'text-ink-2 hover:bg-sunken active:bg-sunken',
  primary: 'text-primary hover:bg-tint active:bg-tint',
  onDark: 'text-white hover:bg-white/15 active:bg-white/15',
} as const

export function IconButton({ label, icon, tone = 'default', className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'press inline-flex size-12 shrink-0 items-center justify-center rounded-full',
        TONE[tone],
        className,
      )}
      {...rest}
    >
      {icon}
    </button>
  )
}
