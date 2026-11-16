import { formatRelative } from '@jotno/shared/format'
import type { RecordSummaryDto } from '@jotno/shared/types/records'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { Inbox as InboxIcon, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAddSheet } from '~/components/shell/add-sheet-context'
import { RecordListSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { IconButton } from '~/components/ui/IconButton'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { PullToRefresh } from '~/components/ui/PullToRefresh'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { useFamily } from '~/lib/queries'
import { fileSrc, useInbox } from '~/lib/record-queries'

const GROUPS = [
  { status: 'needs_review', key: 'ready' },
  { status: 'processing', key: 'reading' },
  { status: 'failed', key: 'failed' },
] as const

/** To review inbox: Ready to check · Reading · Couldn't read. */
export function InboxPage() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const inbox = useInbox()
  const add = useAddSheet()
  const family = useFamily()
  const members = new Map((family.data?.members ?? []).map((m) => [m.id, m]))
  const remove = async (r: RecordSummaryDto) => {
    try {
      await api.delete(`/records/${r.id}`)
      await qc.invalidateQueries({ queryKey: ['inbox'] })
    } catch (e) {
      toast.error(errorMessage(e, t))
    }
  }
  return (
    <>
      <AppBar title={t('review.title')} onBack={() => void navigate({ to: '/app' })} />
      <PullToRefresh onRefresh={() => inbox.refetch()}>
        <div className="w-full space-y-6 px-4 py-4 md:px-6 lg:px-8">
          {inbox.isPending ? (
            <RecordListSkeleton rows={3} />
          ) : inbox.isError ? (
            <ErrorState message={errorMessage(inbox.error, t)} onRetry={() => void inbox.refetch()} />
          ) : !inbox.data.items.length ? (
            <EmptyState
              icon={<InboxIcon size={28} aria-hidden />}
              title={t('review.emptyTitle')}
              body={t('review.emptyBody')}
              action={
                <Button block onClick={add.open}>
                  {t('review.emptyAction')}
                </Button>
              }
            />
          ) : (
            GROUPS.map((g) => {
              const list = inbox.data.items.filter((i) => i.status === g.status)
              if (!list.length) return null
              return (
                <section key={g.key} className="space-y-2">
                  <h2 className="text-md font-semibold">{t(`review.group.${g.key}`)}</h2>
                  <ul className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
                    {list.map((r) => {
                      const m = members.get(r.memberId)
                      const body = (
                        <>
                          <span className="relative size-14 shrink-0 overflow-hidden rounded-input bg-sunken">
                            {r.thumbFileId ? (
                              <img src={fileSrc(r.thumbFileId, 'thumb')} alt="" className="size-full object-cover" />
                            ) : (
                              <span className="block size-full animate-pulse bg-sunken" />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 font-semibold">
                              {m ? <MemberAvatar name={m.name} colorIndex={m.colorIndex} size={24} /> : null}
                              {m?.name}
                            </span>
                            <span className="block text-sm text-ink-2">
                              {g.key === 'reading'
                                ? t('review.reading')
                                : g.key === 'failed'
                                  ? t('review.failedLine')
                                  : t(`recordType.${r.type}`)}
                              {' · '}
                              {formatRelative(new Date(r.createdAt), new Date(), locale)}
                            </span>
                          </span>
                        </>
                      )
                      return (
                        <li
                          key={r.id}
                          className="flex items-center gap-1 rounded-card border border-line bg-surface pr-1 transition-shadow hover:shadow-soft"
                        >
                          {g.key !== 'reading' ? (
                            <Link
                              to="/app/review/$recordId"
                              params={{ recordId: r.id }}
                              className="press flex min-h-20 flex-1 items-center gap-3 p-3"
                            >
                              {body}
                            </Link>
                          ) : (
                            <div
                              className="flex min-h-20 flex-1 items-center gap-3 p-3"
                              aria-busy={g.key === 'reading' || undefined}
                            >
                              {body}
                            </div>
                          )}
                          {g.key === 'failed' ? (
                            <IconButton
                              label={t('review.deleteDraft')}
                              icon={<Trash2 size={20} aria-hidden />}
                              onClick={() => void remove(r)}
                            />
                          ) : null}
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })
          )}
        </div>
      </PullToRefresh>
    </>
  )
}
