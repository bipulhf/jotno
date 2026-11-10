import type { ChatRefDto } from '@jotno/shared/types/chat'
import type { RecordSummaryDto } from '@jotno/shared/types/records'
import { Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import { RecordListSkeleton } from '~/components/skeletons/AppSkeletons'
import { Button } from '~/components/ui/Button'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { RecordCard } from '~/components/ui/RecordCard'
import { Sheet } from '~/components/ui/Sheet'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { useFamily } from '~/lib/queries'
import { useRecordList } from '~/lib/record-queries'
import { recordCardProps, recordTitle } from '../records/record-display'

/** At most this many records go with one question (the API takes the same number). */
export const MAX_REFS = 5

/** Choose records to ask about: the newest first, a filter box, up to five ticked. */
export function RecordPickerSheet({
  open,
  onOpenChange,
  value,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  value: ChatRefDto[]
  onDone: (refs: ChatRefDto[]) => void
}) {
  const { t, locale } = useI18n()
  const family = useFamily()
  const list = useRecordList({}, 40)
  const [picked, setPicked] = useState<ChatRefDto[]>(value)
  const [filter, setFilter] = useState('')
  useEffect(() => {
    if (!open) return
    setPicked(value)
    setFilter('')
  }, [open, value])

  const members = new Map((family.data?.members ?? []).map((m) => [m.id, m]))
  const all = (list.data?.pages.flatMap((p) => p.items) ?? []).filter((r) => r.status !== 'needs_review')
  const words = filter.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  const shown = words.length
    ? all.filter((r) => {
        const hay = [recordTitle(r, t), members.get(r.memberId)?.name, r.doctorName, r.facilityName, r.episode?.title]
          .filter(Boolean)
          .join(' ')
          .toLocaleLowerCase()
        return words.every((w) => hay.includes(w))
      })
    : all
  const full = picked.length >= MAX_REFS

  const toggle = (r: RecordSummaryDto) =>
    setPicked((ps) =>
      ps.some((p) => p.recordId === r.id)
        ? ps.filter((p) => p.recordId !== r.id)
        : ps.length >= MAX_REFS
          ? ps
          : [
              ...ps,
              {
                recordId: r.id,
                recordType: r.type,
                recordDate: r.recordDate,
                title: r.title,
                memberName: members.get(r.memberId)?.name ?? '',
              },
            ],
    )

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('ask.attachTitle')}
      description={t('ask.attachIntro')}
      size="full"
      footer={
        <Button
          block
          onClick={() => {
            onDone(picked)
            onOpenChange(false)
          }}
        >
          {picked.length ? t('ask.attachDone', { n: picked.length }) : t('ask.attachNone')}
        </Button>
      }
    >
      <div className="space-y-4">
        <TextField
          label={t('ask.attachSearch')}
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          autoComplete="off"
        />
        {full ? (
          <p className="text-sm font-medium text-ink-2" role="status">
            {t('ask.attachMax')}
          </p>
        ) : null}
        {list.isPending ? (
          <RecordListSkeleton rows={4} />
        ) : list.isError ? (
          <ErrorState message={errorMessage(list.error, t)} onRetry={() => void list.refetch()} />
        ) : !shown.length ? (
          <EmptyState title={all.length ? t('ask.attachNoMatch') : t('empty.recordsTitle')} />
        ) : (
          <ul className="space-y-2" aria-label={t('ask.attachTitle')}>
            {shown.map((r) => {
              const on = picked.some((p) => p.recordId === r.id)
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    disabled={!on && full}
                    onClick={() => toggle(r)}
                    className="press block w-full rounded-card text-left disabled:opacity-50"
                  >
                    <RecordCard
                      {...recordCardProps(r, members.get(r.memberId), t, locale)}
                      variant="compact"
                      className={cn(on && 'border-primary bg-tint')}
                      trailing={
                        <span
                          aria-hidden
                          className={cn(
                            'mt-2 inline-flex size-6 shrink-0 items-center justify-center rounded-full border-2',
                            on ? 'border-primary bg-primary text-on-primary' : 'border-line-strong bg-surface',
                          )}
                        >
                          {on ? <Check size={16} strokeWidth={3} /> : null}
                        </span>
                      }
                    />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {list.hasNextPage ? (
          <Button
            variant="ghost"
            block
            loading={list.isFetchingNextPage}
            loadingLabel={t('state.loading')}
            onClick={() => void list.fetchNextPage()}
          >
            {t('ask.attachMore')}
          </Button>
        ) : null}
      </div>
    </Sheet>
  )
}
