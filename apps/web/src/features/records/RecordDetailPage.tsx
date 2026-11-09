import { formatDate } from '@jotno/shared/format'
import type { RecordDetailDto } from '@jotno/shared/types/records'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { Download, FolderInput, Lock, Pencil, Trash2, Unlock, UserRound } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { toast } from 'sonner'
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
import { ListSkeleton, Skeleton } from '~/components/ui/Skeleton'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { haptic } from '~/lib/haptics'
import { useFamily } from '~/lib/queries'
import { fileSrc, rk, useEpisodes, useRecord } from '~/lib/record-queries'
import { EpisodeFormSheet } from './EpisodeFormSheet'
import { RecordSections } from './RecordSections'
import { recordTitle } from './record-display'

const FileViewer = lazy(() => import('~/components/ui/FileViewer').then((m) => ({ default: m.FileViewer })))

type SheetKind = null | 'member' | 'episode' | 'privacy' | 'delete' | 'newEpisode'

export function RecordDetailPage({ recordId }: { recordId: string }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const qc = useQueryClient()
  const rec = useRecord(recordId)
  const family = useFamily()
  const [sheet, setSheet] = useState<SheetKind>(null)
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
  return (
    <>
      <AppBar
        title={r ? recordTitle(r, t) : t('nav.records')}
        onBack={() =>
          router.history.length > 1 ? router.history.back() : void navigate({ to: '/app/records', search: {} })
        }
        overflow={items.length ? <OverflowMenu items={items} /> : null}
      />
      <div className="mx-auto max-w-[720px] space-y-6 px-4 py-4">
        {rec.isPending ? (
          <>
            <Skeleton className="h-64 rounded-card" />
            <ListSkeleton rows={2} label={t('state.loading')} />
          </>
        ) : rec.isError || !r ? (
          <ErrorState message={errorMessage(rec.error, t)} onRetry={() => void rec.refetch()} />
        ) : (
          <>
            {r.files.length ? (
              <Suspense fallback={<Skeleton className="h-64 rounded-card" />}>
                <FileViewer files={r.files} title={recordTitle(r, t)} />
              </Suspense>
            ) : null}
            <Card className="flex items-start gap-3 p-4">
              {Icon ? (
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-input bg-tint text-primary">
                  <Icon size={22} aria-hidden />
                </span>
              ) : null}
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-semibold break-words">{recordTitle(r, t)}</p>
                <p className="flex items-center gap-2 text-sm text-ink-2">
                  {member ? (
                    <MemberAvatar
                      name={member.name}
                      colorIndex={member.colorIndex}
                      photoUrl={member.photoUrl}
                      size={24}
                    />
                  ) : null}
                  <span>{member?.name}</span>
                  <span aria-hidden>·</span>
                  <span className="tabular">
                    {r.recordDate ? formatDate(r.recordDate, locale) : t('records.noDate')}
                  </span>
                </p>
                {r.doctor || r.facility ? (
                  <p className="text-sm text-ink-2">
                    {[r.doctor?.name, r.doctor?.specialty, r.facility?.name].filter(Boolean).join(' · ')}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {r.episode ? <Chip variant="episode">{r.episode.title}</Chip> : null}
                  {r.visibility === 'private' ? <Chip variant="private">{t('member.private')}</Chip> : null}
                  {r.status === 'file_only' ? <Chip>{t('records.fileOnly')}</Chip> : null}
                </div>
              </div>
            </Card>
            {r.status === 'file_only' && r.canEdit && !r.medicines.length && !r.tests.length && !r.bill ? (
              <Card tone="tinted" className="space-y-3 p-4">
                <p>{t('records.fileOnlyBody')}</p>
                <Button
                  variant="secondary"
                  onClick={() => void navigate({ to: '/app/records/$recordId/edit', params: { recordId } })}
                >
                  {t('records.addDetails')}
                </Button>
              </Card>
            ) : null}
            <RecordSections r={r} />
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
