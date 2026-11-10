import { formatDate } from '@jotno/shared/format'
import type { DirectoryEntryDto } from '@jotno/shared/types/health'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { ChevronRight, Merge, Stethoscope } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { ChoiceChip } from '~/components/ui/Chip'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { OverflowMenu } from '~/components/ui/OverflowMenu'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { Sheet } from '~/components/ui/Sheet'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { useMe } from '~/lib/queries'
import { hk, useDirectory } from './queries'

type Kind = 'doctors' | 'facilities'

/** Doctors & hospitals (02 §6.8): visits per entry; admins edit names and merge duplicates (E2E-505). */
export function DirectoryPage() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const qc = useQueryClient()
  const me = useMe()
  const isAdmin = me.data?.role === 'owner' || me.data?.role === 'admin'
  const [kind, setKind] = useState<Kind>('doctors')
  const [selecting, setSelecting] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [keep, setKeep] = useState<string | null>(null)
  const [mergeOpen, setMergeOpen] = useState(false)
  const [edit, setEdit] = useState<DirectoryEntryDto | null>(null)
  const [name, setName] = useState('')
  const [specialty, setSpecialty] = useState('')
  const q = useDirectory(kind)
  const entries = q.data ?? []
  const chosen = entries.filter((e) => picked.includes(e.id))

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: hk.directory(kind) })
    await qc.invalidateQueries({ queryKey: ['records'] })
  }
  const merge = async () => {
    if (!keep) return
    try {
      await api.post(`/directory/${kind}/merge`, { keepId: keep, mergeIds: picked.filter((id) => id !== keep) })
      await refresh()
      toast.success(t('health.dir.merged'))
      setMergeOpen(false)
      setSelecting(false)
      setPicked([])
    } catch (e) {
      toast.error(errorMessage(e, t))
    }
  }
  const save = async () => {
    if (!edit) return
    try {
      await api.patch(`/directory/${kind}/${edit.id}`, {
        name: name.trim() || undefined,
        ...(kind === 'doctors' ? { specialty: specialty.trim() || null } : {}),
      })
      await refresh()
      setEdit(null)
    } catch (e) {
      toast.error(errorMessage(e, t))
    }
  }

  return (
    <>
      <AppBar
        title={t('health.dir.title')}
        onBack={() => (router.history.length > 1 ? router.history.back() : void navigate({ to: '/app/family' }))}
        overflow={
          isAdmin && entries.length > 1 ? (
            <OverflowMenu
              items={[
                {
                  key: 'merge',
                  label: t('health.dir.merge'),
                  icon: <Merge size={20} aria-hidden />,
                  onSelect: () => setSelecting(true),
                },
              ]}
            />
          ) : null
        }
      />
      <div className="mx-auto max-w-[960px] space-y-4 px-4 py-4">
        <SegmentedControl
          label={t('health.dir.kind')}
          value={kind}
          onChange={(k) => {
            setKind(k)
            setPicked([])
            setSelecting(false)
          }}
          segments={[
            { value: 'doctors', label: t('health.dir.doctors') },
            { value: 'facilities', label: t('health.dir.facilities') },
          ]}
        />
        {selecting ? (
          <div className="flex flex-wrap gap-2">
            <Button
              icon={<Merge size={18} aria-hidden />}
              disabled={picked.length < 2}
              onClick={() => {
                setKeep(picked[0] ?? null)
                setMergeOpen(true)
              }}
            >
              {t('health.dir.mergeSelected', { n: picked.length })}
            </Button>
            <Button variant="ghost" onClick={() => (setSelecting(false), setPicked([]))}>
              {t('action.cancel')}
            </Button>
          </div>
        ) : null}
        {q.isPending ? (
          <ListSkeleton rows={4} label={t('state.loading')} />
        ) : q.isError ? (
          <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
        ) : !entries.length ? (
          <EmptyState
            icon={<Stethoscope size={28} aria-hidden />}
            title={t('health.dir.emptyTitle')}
            body={t('health.dir.emptyBody')}
          />
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {entries.map((e) => {
              const meta = [
                e.specialty,
                t('health.dir.visits', { n: e.visits }),
                e.lastVisit ? formatDate(e.lastVisit, locale) : null,
              ]
                .filter(Boolean)
                .join(' · ')
              return (
                <li key={e.id} className="px-4 py-2">
                  {selecting ? (
                    <Checkbox
                      label={`${e.name}${meta ? ` — ${meta}` : ''}`}
                      checked={picked.includes(e.id)}
                      onChange={(ev) =>
                        setPicked((p) => (ev.target.checked ? [...p, e.id] : p.filter((x) => x !== e.id)))
                      }
                    />
                  ) : (
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => {
                        setEdit(e)
                        setName(e.name)
                        setSpecialty(e.specialty ?? '')
                      }}
                      className="press flex min-h-12 w-full flex-col justify-center text-left disabled:cursor-default"
                    >
                      <span className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 font-semibold">{e.name}</span>
                        {isAdmin ? <ChevronRight size={20} aria-hidden className="shrink-0 text-ink-2" /> : null}
                      </span>
                      <span className="text-sm text-ink-2">{meta}</span>
                      {e.members.length ? <span className="text-sm text-ink-2">{e.members.join(', ')}</span> : null}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <Sheet
        open={mergeOpen}
        onOpenChange={setMergeOpen}
        title={t('health.dir.mergeTitle')}
        description={t('health.dir.mergeBody')}
        footer={
          <Button block disabled={!keep} onClick={() => void merge()}>
            {t('health.dir.mergeConfirm')}
          </Button>
        }
      >
        <div className="flex flex-col gap-2" role="radiogroup" aria-label={t('health.dir.keepWhich')}>
          {chosen.map((e) => (
            <ChoiceChip
              key={e.id}
              selected={keep === e.id}
              onClick={() => setKeep(e.id)}
              className="justify-start text-left"
            >
              {e.name}
            </ChoiceChip>
          ))}
        </div>
      </Sheet>
      <Sheet
        open={edit !== null}
        onOpenChange={(o) => !o && setEdit(null)}
        title={t('health.dir.edit')}
        footer={
          <Button block onClick={() => void save()}>
            {t('action.save')}
          </Button>
        }
      >
        <div className="space-y-4">
          <TextField label={t('health.dir.name')} value={name} onChange={(e) => setName(e.target.value)} />
          {kind === 'doctors' ? (
            <TextField
              label={t('records.specialty')}
              optionalLabel={t('common.optional')}
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
            />
          ) : null}
        </div>
      </Sheet>
    </>
  )
}
