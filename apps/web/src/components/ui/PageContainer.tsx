import type { HTMLAttributes } from 'react'
import { cn } from '~/lib/cn'

const WIDTHS = {
  narrow: 'max-w-3xl',
  default: 'max-w-5xl',
  wide: 'max-w-[1400px]',
  full: 'max-w-none',
} as const

/** Responsive page wrapper aligning horizontal gutters with AppBar and capping line length on laptops. */
export function PageContainer({
  size = 'wide',
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { size?: keyof typeof WIDTHS }) {
  return (
    <div className={cn('mx-auto w-full px-4 py-4 md:px-6 md:py-5 lg:px-8 lg:py-6', WIDTHS[size], className)} {...rest}>
      {children}
    </div>
  )
}
