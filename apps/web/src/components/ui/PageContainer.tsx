import type { HTMLAttributes } from 'react'
import { cn } from '~/lib/cn'

/**
 * Page gutters line up with the AppBar at each breakpoint. The shared desktop shell caps the
 * workspace width; individual pages use columns when the task benefits from them.
 */
export function PageContainer({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('w-full px-4 py-4 md:px-6 md:py-5 lg:px-10 lg:py-7', className)} {...rest}>
      {children}
    </div>
  )
}
