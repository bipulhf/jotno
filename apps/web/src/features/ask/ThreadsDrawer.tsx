import { formatRelative } from '@jotno/shared/format'
import type { ChatThreadDto } from '@jotno/shared/types/chat'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageSquarePlus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { IconButton } from '~/components/ui/IconButton'
import { Sheet } from '~/components/ui/Sheet'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'

export const threadsKey = ['chat', 'threads'] as const

/** Thread list (private to this user): search, open, new chat, delete. */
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
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const [filter, setFilter] = useState('')
  const [del, setDel] = useState<ChatThreadDto | null>(null)
  const q = useQuery({
    queryKey: threadsKey,
    queryFn: () => api.get<{ threads: ChatThreadDto[] }>('/chat/threads'),
    enabled: open,
  })
  const list = (q.data?.threads ?? []).filter((th) =>
    filter.trim() ? (th.title ?? '').toLowerCase().includes(filter.trim().toLowerCase()) : true,
  )
  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange} title={t('ask.threads')} size="full">
        <div className="space-y-3">
          <Button block icon={<MessageSquarePlus size={20} aria-hidden />} onClick={onNew}>
            {t('ask.newChat')}
          </Button>
          <TextField label={t('ask.searchThreads')} value={filter} onChange={(e) => setFilter(e.target.value)} />
          {q.isPending ? (
            <ListSkeleton rows={3} label={t('state.loading')} />
          ) : !list.length ? (
            <p className="py-6 text-center text-ink-2">{t('ask.noThreads')}</p>
          ) : (
            <ul className="-mx-4 divide-y divide-line">
              {list.map((th) => (
                <li key={th.id} className="flex items-center gap-1 pr-2">
                  <button
                    type="button"
                    aria-current={th.id === current ? 'true' : undefined}
                    onClick={() => onPick(th.id)}
                    className={cn(
                      'press flex min-h-14 min-w-0 flex-1 flex-col justify-center px-4 text-left hover:bg-sunken',
                      th.id === current && 'bg-tint',
                    )}
                  >
                    <span className="truncate font-medium">{th.title || t('ask.untitled')}</span>
                    <span className="text-sm text-ink-2">
                      {formatRelative(new Date(th.updatedAt), new Date(), locale)}
                    </span>
                  </button>
                  <IconButton
                    label={t('ask.deleteThread', { title: th.title || t('ask.untitled') })}
                    icon={<Trash2 size={20} aria-hidden />}
                    onClick={() => setDel(th)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </Sheet>
      <ConfirmSheet
        open={del !== null}
        onOpenChange={(o) => !o && setDel(null)}
        title={t('ask.deleteThreadTitle')}
        body={t('ask.deleteThreadBody')}
        confirmLabel={t('action.delete')}
        destructive
        onConfirm={async () => {
          if (!del) return
          try {
            await api.delete(`/chat/threads/${del.id}`)
            await qc.invalidateQueries({ queryKey: threadsKey })
            if (del.id === current) onNew()
            setDel(null)
          } catch (e) {
            toast.error(errorMessage(e, t))
          }
        }}
      />
    </>
  )
}
