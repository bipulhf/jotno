import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import type { ReactNode } from 'react'
import { Drawer } from 'vaul'
import { useIsTablet } from '~/hooks/use-media-query'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'

export type SheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** Visually hide the title (still announced). */
  hideTitle?: boolean
  description?: string | undefined
  children: ReactNode
  footer?: ReactNode
  /** `full` = full-screen flow on phones. */
  size?: 'auto' | 'full'
}

/** Bottom sheet on phones (swipe down, drag handle); centred dialog on tablet/desktop. */
export function Sheet({
  open,
  onOpenChange,
  title,
  hideTitle,
  description,
  children,
  footer,
  size = 'auto',
}: SheetProps) {
  const wide = useIsTablet()
  const t = useT()
  const header = (TitleCmp: typeof Dialog.Title, DescCmp: typeof Dialog.Description) => (
    <div className={cn('flex items-start gap-2 px-4 pt-2', hideTitle && 'sr-only')}>
      <div className="min-w-0 flex-1 pt-2.5">
        <TitleCmp className="font-heading text-lg font-semibold text-ink">{title}</TitleCmp>
        {description ? <DescCmp className="mt-1 text-ink-2">{description}</DescCmp> : null}
      </div>
      <Dialog.Close asChild>
        <button
          type="button"
          aria-label={t('action.close')}
          className="press inline-flex size-12 items-center justify-center rounded-full text-ink-2"
        >
          <X size={22} aria-hidden />
        </button>
      </Dialog.Close>
    </div>
  )

  if (wide) {
    return (
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim" />
          <Dialog.Content
            aria-describedby={description ? undefined : undefined}
            className="fixed top-1/2 left-1/2 z-50 flex max-h-[88vh] w-[min(560px,calc(100vw-48px))] -translate-x-1/2 -translate-y-1/2 flex-col rounded-sheet bg-surface shadow-float"
          >
            {header(Dialog.Title, Dialog.Description)}
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-4">{children}</div>
            {footer ? <div className="flex flex-col gap-2 border-t border-line px-4 py-3">{footer}</div> : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    )
  }

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-scrim" />
        <Drawer.Content
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-sheet bg-surface shadow-float outline-none',
            size === 'full' ? 'h-[96dvh]' : 'max-h-[92dvh]',
          )}
        >
          <Drawer.Handle className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line-strong/60" />
          {header(Drawer.Title as typeof Dialog.Title, Drawer.Description as typeof Dialog.Description)}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-6">{children}</div>
          {footer ? (
            <div className="flex flex-col gap-2 border-t border-line px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
              {footer}
            </div>
          ) : (
            <div className="pb-[env(safe-area-inset-bottom)]" />
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
