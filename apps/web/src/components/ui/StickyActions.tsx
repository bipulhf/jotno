import type { ReactNode } from 'react'
import { useKeyboardInset } from '~/hooks/use-keyboard-inset'
import { cn } from '~/lib/cn'

/**
 * Bottom action bar for the screen's primary action. Stays above the on-screen keyboard.
 * `withNav` lifts it above the mobile bottom nav.
 */
export function StickyActions({
  children,
  withNav = false,
  className,
}: {
  children: ReactNode
  withNav?: boolean
  className?: string | undefined
}) {
  const keyboard = useKeyboardInset()
  return (
    <div
      style={keyboard ? { bottom: keyboard } : undefined}
      className={cn(
        'fixed inset-x-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 backdrop-blur-sm md:static md:mt-6 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none',
        keyboard
          ? 'pb-3'
          : withNav
            ? 'bottom-[calc(64px+env(safe-area-inset-bottom))] pb-3'
            : 'bottom-0 pb-[max(12px,env(safe-area-inset-bottom))]',
        className,
      )}
    >
      <div className="mx-auto flex max-w-[720px] flex-col gap-2">{children}</div>
    </div>
  )
}

/** Spacer so content isn't hidden behind StickyActions on phones. */
export function StickyActionsSpacer({ rows = 1 }: { rows?: number }) {
  return <div aria-hidden className="md:hidden" style={{ height: 24 + rows * 56 }} />
}
