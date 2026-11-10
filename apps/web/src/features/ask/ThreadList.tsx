import { formatRelative } from '@jotno/shared/format'
import type { ChatThreadDto } from '@jotno/shared/types/chat'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageSquare, MessageSquarePlus, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { RowsSkeleton } from '~/components/skeletons/AppSkeletons'
import { Button } from '~/components/ui/Button'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'

export const threadsKey = ['chat', 'threads'] as const

type Group = 'today' | 'week' | 'older'
const DAY = 24 * 60 * 60 * 1000

function groupOf(updatedAt: string, now: Date): Group {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  const at = new Date(updatedAt).getTime()
  if (at >= start.getTime()) return 'today'
  if (at >= start.getTime() - 6 * DAY) return 'week'
  return 'older'
}

/** The user's own chats (private to them): new chat, filter, grouped by day, open, delete. */
export function ThreadList({
  current,
  onPick,
  onNew,
  className,
}: {
  current: string | undefined
  onPick: (id: string) => void
  onNew: () => void
  className?: string
}) {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const [filter, setFilter] = useState('')
  const [del, setDel] = useState<ChatThreadDto | null>(null)
  const q = useQuery({
    queryKey: threadsKey,
    queryFn: () => api.get<{ threads: ChatThreadDto[] }>('/chat/threads'),
  })
  const needle = filter.trim().toLowerCase()
  const list = (q.data?.threads ?? []).filter((th) => (needle ? (th.title ?? '').toLowerCase().includes(needle) : true))
  const now = new Date()
  const groups = (['today', 'week', 'older'] as const)
    .map((g) => ({ g, items: list.filter((th) => groupOf(th.updatedAt, now) === g) }))
    .filter((x) => x.items.length)

  return (
    <div className={cn('flex min-h-0 flex-col gap-3', className)}>
      <Button block icon={<MessageSquarePlus size={20} aria-hidden />} onClick={onNew}>
        {t('ask.newChat')}
      </Button>
      <div className="relative">
        <label htmlFor="thread-filter" className="sr-only">
          {t('ask.searchThreads')}
        </label>
        <Search
          size={18}
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3"
        />
        <input
          id="thread-filter"
          type="search"
          autoComplete="off"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={t('ask.searchThreads')}
          className="min-h-11 w-full rounded-full border border-line bg-surface pr-3 pl-9 text-base text-ink placeholder:text-ink-3 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 [&::-webkit-search-cancel-button]:appearance-none"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {q.isPending ? (
          <RowsSkeleton rows={4} />
        ) : !groups.length ? (
          <p className="py-8 text-center text-ink-2">{t('ask.noThreads')}</p>
        ) : (
          <div className="space-y-4">
            {groups.map(({ g, items }) => (
              <section key={g} aria-label={t(`ask.threadGroup.${g}`)} className="space-y-1">
                <h3 className="px-3 text-sm font-medium text-ink-2">{t(`ask.threadGroup.${g}`)}</h3>
                <ul className="space-y-0.5">
                  {items.map((th) => {
                    const active = th.id === current
                    const title = th.title || t('ask.untitled')
                    return (
                      <li key={th.id} className="group relative">
                        <button
                          type="button"
                          aria-current={active ? 'true' : undefined}
                          onClick={() => onPick(th.id)}
                          className={cn(
                            'press flex min-h-14 w-full items-center gap-3 rounded-2xl py-2 pr-12 pl-3 text-left transition-colors',
                            active ? 'bg-lilac text-on-accent' : 'hover:bg-sunken',
                          )}
                        >
                          <MessageSquare
                            size={18}
                            aria-hidden
                            className={cn('shrink-0', active ? 'text-on-accent' : 'text-ink-3')}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{title}</span>
                            <span className={cn('block text-sm', active ? 'text-on-accent/75' : 'text-ink-2')}>
                              {formatRelative(new Date(th.updatedAt), now, locale)}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label={t('ask.deleteThread', { title })}
                          onClick={() => setDel(th)}
                          className={cn(
                            'press absolute top-1/2 right-1 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full transition-opacity',
                            active ? 'text-on-accent hover:bg-surface/40' : 'text-ink-2 hover:bg-surface',
                            'pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100',
                          )}
                        >
                          <Trash2 size={18} aria-hidden />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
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
    </div>
  )
}
