import { EllipsisVertical } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { type ReactNode, useState } from 'react'
import { useIsTablet } from '~/hooks/use-media-query'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { IconButton } from './IconButton'
import { Sheet } from './Sheet'

export type MenuItem = {
  key: string
  label: string
  icon?: ReactNode
  onSelect: () => void
  destructive?: boolean
  disabled?: boolean
}

/** "⋮" overflow menu: bottom sheet on phones, dropdown on tablet/desktop. */
export function OverflowMenu({
  items,
  label,
  title,
  triggerIcon,
}: {
  items: MenuItem[]
  label?: string | undefined
  title?: string | undefined
  triggerIcon?: ReactNode | undefined
}) {
  const t = useT()
  const wide = useIsTablet()
  const [open, setOpen] = useState(false)
  const name = label ?? t('action.more')
  const icon = triggerIcon ?? <EllipsisVertical size={24} aria-hidden />
  const trigger = <IconButton label={name} icon={icon} />

  if (wide) {
    return (
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={4}
            className="z-50 min-w-56 rounded-card border border-line bg-surface p-1 shadow-float"
          >
            {items.map((it) => (
              <DropdownMenu.Item
                key={it.key}
                disabled={it.disabled}
                onSelect={it.onSelect}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-3 rounded-input px-3 outline-none data-[disabled]:opacity-50 data-[highlighted]:bg-sunken',
                  it.destructive ? 'text-high' : 'text-ink',
                )}
              >
                {it.icon}
                {it.label}
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }

  return (
    <>
      <IconButton label={name} icon={icon} onClick={() => setOpen(true)} aria-haspopup="dialog" />
      <Sheet open={open} onOpenChange={setOpen} title={title ?? name} hideTitle={!title}>
        <ul className="-mx-4">
          {items.map((it) => (
            <li key={it.key}>
              <button
                type="button"
                disabled={it.disabled}
                onClick={() => {
                  setOpen(false)
                  it.onSelect()
                }}
                className={cn(
                  'press flex min-h-14 w-full items-center gap-3 px-4 text-left font-medium hover:bg-sunken disabled:opacity-50',
                  it.destructive ? 'text-high' : 'text-ink',
                )}
              >
                <span className={it.destructive ? 'text-high' : 'text-primary'}>{it.icon}</span>
                {it.label}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  )
}
