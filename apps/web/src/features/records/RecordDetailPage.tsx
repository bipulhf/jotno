import { formatDate } from '@jotno/shared/format'
import type { RecordDetailDto } from '@jotno/shared/types/records'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import {
  Download,
  FolderInput,
  Lock,
  MessageCircleQuestion,
  Pencil,
  Share2,
  Trash2,
  Unlock,
  UserRound,
} from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { toast } from 'sonner'
import { RecordDetailSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { Chip } from '~/components/ui/Chip'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { ErrorState } from '~/components/ui/ErrorState'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { MemberStrip } from '~/components/ui/MemberStrip'
import { type MenuItem, OverflowMenu } from '~/components/ui/OverflowMenu'
import { RECORD_ICON } from '~/components/ui/RecordCard'
import { Sheet } from '~/components/ui/Sheet'
import { Skeleton } from '~/components/ui/Skeleton'
import { useIsDesktop } from '~/hooks/use-media-query'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { haptic } from '~/lib/haptics'
import { forgetRecord, OfflineMissing } from '~/lib/offline-store'
import { useFamily } from '~/lib/queries'
import { fileSrc, rk, useEpisodes, useRecord } from '~/lib/record-queries'
import { RecordReminderButton } from '../reminders/RecordReminderButton'
import { EpisodeFormSheet } from './EpisodeFormSheet'
import { RecordSections } from './RecordSections'
import { recordTitle } from './record-display'

const FileViewer = lazy(() => import('~/components/ui/FileViewer').then((m) => ({ default: m.FileViewer })))

type SheetKind = null | 'member' | 'episode' | 'privacy' | 'delete' | 'newEpisode'

export function RecordDetailPage({ recordId, embedded = false }: { recordId: string; embedded?: boolean }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const qc = useQueryClient()
  const rec = useRecord(recordId)
  const family = useFamily()
  const [sheet, setSheet] = useState<SheetKind>(null)
  const isDesktop = useIsDesktop()
  const r = rec.data
  const episodes = useEpisodes(r?.memberId)
  const member = family.data?.members.find((m) => m.id === r?.memberId)

  const patch = async (body: Record<string, unknown>, done: string) => {
    try {
      const next = await api.patch<RecordDetailDto>(`/records/${recordId}`, body)
      qc.setQueryData(rk.detail(recordId), next)
      await qc.invalidateQueries({ queryKey: ['records', 'list'] })
      await qc.invalidateQueries({ queryKey: ['records', 'episodes'] })
      haptic(10)
      toast.success(done)
      setSheet(null)
    } catch (e) {
      toast.error(errorMessage(e, t))
    }
  }

  const items: MenuItem[] = []
  if (r && r.status !== 'needs_review')
    items.push({
      key: 'ask',
      label: t('records.action.ask'),
      icon: <MessageCircleQuestion size={20} aria-hidden />,
      onSelect: () => void navigate({ to: '/app/ask', search: { mode: 'chat', ref: recordId } }),
    })
  if (r?.canEdit) {
    items.push({
      key: 'edit',
      label: t('records.action.edit'),
      icon: <Pencil size={20} aria-hidden />,
      onSelect: () => void navigate({ to: '/app/records/$recordId/edit', params: { recordId } }),
    })
    items.push({
      key: 'episode',
      label: t('records.action.episode'),
      icon: <FolderInput size={20} aria-hidden />,
      onSelect: () => setSheet('episode'),
    })
    items.push({
      key: 'member',
      label: t('records.action.member'),
      icon: <UserRound size={20} aria-hidden />,
      onSelect: () => setSheet('member'),
    })
  }
  if (r?.canSetPrivate)
    items.push({
      key: 'privacy',
      label: r.visibility === 'private' ? t('records.action.share') : t('records.action.private'),
      icon: r.visibility === 'private' ? <Unlock size={20} aria-hidden /> : <Lock size={20} aria-hidden />,
      onSelect: () => setSheet('privacy'),
    })
  if (r?.canEdit && r.status !== 'needs_review')
    items.push({
      key: 'doctor',
      label: t('share.cta'),
      icon: <Share2 size={20} aria-hidden />,
      onSelect: () => void navigate({ to: '/app/share', search: { member: r.memberId, record: recordId } }),
    })
  if (r?.files[0])
    items.push({
      key: 'download',
      label: t('records.action.download'),
      icon: <Download size={20} aria-hidden />,
      onSelect: () => window.location.assign(`${fileSrc(r.files[0]?.id ?? '', 'original')}&download=1`),
    })
  if (r?.canEdit)
    items.push({
      key: 'delete',
      label: t('action.delete'),
      icon: <Trash2 size={20} aria-hidden />,
      destructive: true,
      onSelect: () => setSheet('delete'),
    })

  const Icon = r ? RECORD_ICON[r.isImaging ? 'imaging' : r.type] : null
  const quick = items.filter((i) => ['ask', 'edit', 'doctor', 'download'].includes(i.key))
  // desktop: image | fields side by side (02 §3.3); the embedded pane (records list | detail) stays one column
  const split = !embedded && isDesktop && Boolean(r?.files.length)
  return (
    <>
      {embedded ? (
        <div className="flex min-h-12 items-center gap-2 px-4 pt-4">
          <h2 className="min-w-0 flex-1 truncate font-heading text-lg font-semibold">
            {r ? recordTitle(r, t) : t('state.loading')}
          </h2>
          {items.length ? <OverflowMenu items={items} /> : null}
        </div>
      ) : (
        <AppBar
          title={r ? recordTitle(r, t) : t('nav.records')}
          onBack={() =>
            router.history.length > 1 ? router.history.back() : void navigate({ to: '/app/records', search: {} })
          }
          overflow={items.length ? <OverflowMenu items={items} /> : null}
        />
      )}
      <div
        className={cn(
          'w-full px-4 py-4',
          split
            ? 'grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start gap-6 lg:px-8'
            : embedded
              ? 'space-y-6'
              : 'space-y-6 md:px-6 lg:px-8',
        )}
      >
        {rec.isPending ? (
          <RecordDetailSkeleton split={split} />
        ) : rec.isError || !r ? (
          <ErrorState
            message={rec.error instanceof OfflineMissing ? t('state.notOffline') : errorMessage(rec.error, t)}
            onRetry={() => void rec.refetch()}
          />
        ) : (
          <>
            {r.files.length ? (
              <div className={cn(split && 'sticky top-20 max-h-[calc(100dvh-6rem)]')}>
                <Suspense fallback={<Skeleton className="h-64 rounded-card" />}>
                  <FileViewer files={r.files} title={recordTitle(r, t)} tall={split} />
                </Suspense>
              </div>
            ) : null}
            <div
              className={cn(
                'min-w-0 space-y-6',
                // laptops without a file: the facts stay beside the details instead of one narrow column
                !split &&
                  !embedded &&
                  'lg:grid lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)]',
              )}
            >
              <div className={cn('min-w-0 space-y-6', !split && !embedded && 'lg:sticky lg:top-24')}>
                {/* the title is already the page heading: here only the facts, then the actions */}
                <section className="space-y-4 rounded-card border border-line bg-surface p-4">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 md:gap-x-6">
                    <div className="flex items-center gap-3">
                      {Icon ? (
                        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-input bg-tint text-primary max-[399px]:hidden">
                          <Icon size={20} aria-hidden />
                        </span>
                      ) : null}
                      <div className="min-w-0">
                        <p className="text-sm text-ink-2">{t('records.type')}</p>
                        <p className="font-medium">{t(`recordType.${r.type}`)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {member ? (
                        <MemberAvatar
                          name={member.name}
                          colorIndex={member.colorIndex}
                          photoUrl={member.photoUrl}
                          size={40}
                        />
                      ) : null}
                      <div className="min-w-0">
                        <p className="text-sm text-ink-2">{t('records.forMember')}</p>
                        <p className="truncate font-medium">{member?.name}</p>
                      </div>
                    </div>
                    <div>
                      <p className="text-sm text-ink-2">{t('records.date')}</p>
                      <p className="font-medium tabular">
                        {r.recordDate ? formatDate(r.recordDate, locale) : t('records.noDate')}
                      </p>
                    </div>
                    {r.doctor?.name ? (
                      <div className="col-span-2 sm:col-span-1">
                        <p className="text-sm text-ink-2">{t('records.doctor')}</p>
                        <p className="font-medium break-words">
                          {r.doctor.name}
                          {r.doctor.specialty ? <span className="text-ink-2"> · {r.doctor.specialty}</span> : null}
                        </p>
                      </div>
                    ) : null}
                    {r.facility?.name ? (
                      <div className="col-span-2">
                        <p className="text-sm text-ink-2">{t('records.facility')}</p>
                        <p className="font-medium break-words">{r.facility.name}</p>
                      </div>
                    ) : null}
                  </div>
                  {r.episode || r.visibility === 'private' || r.status === 'file_only' ? (
                    <div className="flex flex-wrap gap-1.5">
                      {r.episode ? <Chip variant="episode">{r.episode.title}</Chip> : null}
                      {r.visibility === 'private' ? <Chip variant="private">{t('member.private')}</Chip> : null}
                      {r.status === 'file_only' ? <Chip>{t('records.fileOnly')}</Chip> : null}
                    </div>
                  ) : null}
                  {/* the main actions stay in view on every screen; the rest live in the ⋮ menu */}
                  {quick.length ? (
                    <div className="-mx-4 flex gap-2 overflow-x-auto border-t border-line px-4 pt-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
                      {quick.map((a) => (
                        <Button
                          key={a.key}
                          variant="secondary"
                          size="sm"
                          className="shrink-0"
                          icon={a.icon}
                          onClick={a.onSelect}
                        >
                          {a.label}
                        </Button>
                      ))}
                    </div>
                  ) : null}
                </section>
                {r.status === 'file_only' && r.canEdit && !r.medicines.length && !r.tests.length && !r.bill ? (
                  <Card tone="tinted" className="space-y-3 p-4">
                    {r.extractionMeta?.reason === 'quota_exhausted' ? (
                      <p className="font-semibold">{t('errors.AI_UPLOAD_LIMIT')}</p>
                    ) : null}
                    {r.extractionMeta?.reason === 'ai_not_configured' ? (
                      <p className="font-semibold">{t('errors.AI_NOT_CONFIGURED')}</p>
                    ) : null}
                    <p>{t('records.fileOnlyBody')}</p>
                    <Button
                      variant="secondary"
                      onClick={() => void navigate({ to: '/app/records/$recordId/edit', params: { recordId } })}
                    >
                      {t('records.addDetails')}
                    </Button>
                    {r.extractionMeta?.reason === 'quota_exhausted' ? (
                      <Button variant="ghost" onClick={() => void navigate({ to: '/app/settings' })}>
                        {t('limits.ai.upgrade')}
                      </Button>
                    ) : null}
                  </Card>
                ) : null}
              </div>
              <div className="min-w-0 space-y-6">
                <RecordSections r={r} />
                <RecordReminderButton r={r} />
              </div>
            </div>
          </>
        )}
      </div>

      {r && family.data ? (
        <>
          <Sheet
            open={sheet === 'member'}
            onOpenChange={(o) => !o && setSheet(null)}
            title={t('records.action.member')}
          >
            <MemberStrip
              label={t('add.forWhom')}
              allowEveryone={false}
              members={family.data.members.map((m) => ({
                id: m.id,
                name: m.name,
                colorIndex: m.colorIndex,
                photoUrl: m.photoUrl,
              }))}
              value={r.memberId}
              onChange={(id) => id && id !== r.memberId && void patch({ memberId: id }, t('records.moved'))}
            />
          </Sheet>
          <Sheet
            open={sheet === 'episode'}
            onOpenChange={(o) => !o && setSheet(null)}
            title={t('records.action.episode')}
          >
            <ul className="-mx-4">
              {(episodes.data ?? []).map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    aria-pressed={r.episode?.id === e.id}
                    onClick={() => void patch({ episodeId: e.id }, t('records.addedToEpisode'))}
                    className="press flex min-h-14 w-full flex-col justify-center px-4 text-left hover:bg-sunken aria-pressed:text-primary"
                  >
                    <span className="font-medium">{e.title}</span>
                    <span className="text-sm text-ink-2">{formatDate(e.startDate, locale)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-3 grid gap-2">
              <Button variant="secondary" onClick={() => setSheet('newEpisode')}>
                {t('records.episode.new')}
              </Button>
              {r.episode ? (
                <Button
                  variant="ghost"
                  onClick={() => void patch({ episodeId: null }, t('records.removedFromEpisode'))}
                >
                  {t('records.episode.removeFrom')}
                </Button>
              ) : null}
            </div>
          </Sheet>
          <EpisodeFormSheet
            open={sheet === 'newEpisode'}
            onOpenChange={(o) => !o && setSheet(null)}
            family={family.data}
            defaultMember={r.memberId}
            onSaved={(e) => void patch({ episodeId: e.id }, t('records.addedToEpisode'))}
          />
          <ConfirmSheet
            open={sheet === 'privacy'}
            onOpenChange={(o) => !o && setSheet(null)}
            title={r.visibility === 'private' ? t('records.privacy.shareTitle') : t('records.privacy.privateTitle')}
            body={r.visibility === 'private' ? t('records.privacy.shareBody') : t('records.privacy.privateBody')}
            confirmLabel={r.visibility === 'private' ? t('records.action.share') : t('records.action.private')}
            onConfirm={() =>
              patch({ visibility: r.visibility === 'private' ? 'family' : 'private' }, t('records.privacy.done'))
            }
          />
          <ConfirmSheet
            open={sheet === 'delete'}
            onOpenChange={(o) => !o && setSheet(null)}
            title={t('records.delete.title')}
            body={t('records.delete.body')}
            confirmLabel={t('action.delete')}
            destructive
            onConfirm={async () => {
              try {
                await api.delete(`/records/${recordId}`)
                await forgetRecord(recordId)
                await qc.invalidateQueries({ queryKey: ['records'] })
                await qc.invalidateQueries({ queryKey: ['usage'] })
                toast.success(t('records.delete.done'))
                await navigate({ to: '/app/records', search: {}, replace: true })
              } catch (e) {
                toast.error(errorMessage(e, t))
              }
            }}
          />
        </>
      ) : null}
    </>
  )
}
