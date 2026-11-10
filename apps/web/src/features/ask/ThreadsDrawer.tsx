import { Sheet } from '~/components/ui/Sheet'
import { useT } from '~/i18n/context'
import { ThreadList } from './ThreadList'

/** Chat history on phones and tablets (a sheet); on desktop the same list sits beside the chat. */
export function ThreadsDrawer({
  open,
  onOpenChange,
  current,
  onPick,
  onNew,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  current: string | undefined
  onPick: (id: string) => void
  onNew: () => void
}) {
  const t = useT()
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t('ask.threads')} size="full">
      <ThreadList current={current} onPick={onPick} onNew={onNew} className="h-full" />
    </Sheet>
  )
}
