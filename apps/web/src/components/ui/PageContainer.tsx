import type { HTMLAttributes } from 'react'
import { cn } from '~/lib/cn'

/**
 * Page wrapper: the gutters line up with the AppBar, and the page uses the full width on tablets and
 * laptops — pages lay their content out in columns instead of capping it to a narrow strip.
 */
export function PageContainer({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('w-full px-4 py-4 md:px-6 md:py-5 lg:px-8 lg:py-6', className)} {...rest}>
      {children}
    </div>
  )
}
