import { formatDate } from '@jotno/shared/format'
import type { DirectoryEntryDto } from '@jotno/shared/types/health'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { Building2, CalendarDays, ChevronRight, Merge, Search, Stethoscope } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { RowsSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { ChoiceChip } from '~/components/ui/Chip'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { OverflowMenu } from '~/components/ui/OverflowMenu'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { Sheet } from '~/components/ui/Sheet'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { useFamily, useMe } from '~/lib/queries'
import { DirectoryEntrySheet, type DirectoryKind } from './DirectoryEntrySheet'
import { hk, useDirectory } from './queries'

type Kind = DirectoryKind

/**
 * Doctors & hospitals (02 §6.8): search, visits per entry and who went; tap one for every visit.
 * Admins edit names and merge duplicates (E2E-505).
 */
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
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<DirectoryEntryDto | null>(null)
  const q = useDirectory(kind)
  const other = useDirectory(kind === 'doctors' ? 'facilities' : 'doctors')
  const family = useFamily()
  const entries = q.data ?? []
  const chosen = entries.filter((e) => picked.includes(e.id))
  const needle = query.trim().toLowerCase()
  const shown = needle
    ? entries.filter((e) => `${e.name} ${e.specialty ?? ''} ${e.members.join(' ')}`.toLowerCase().includes(needle))
    : entries
  const byId = useMemo(() => new Map((family.data?.members ?? []).map((m) => [m.id, m])), [family.data])
  const byName = useMemo(() => new Map((family.data?.members ?? []).map((m) => [m.name, m])), [family.data])
  const count = (k: Kind) => (k === kind ? q.data : other.data)?.length
  const startEdit = (e: DirectoryEntryDto) => {
    setOpen(null)
    setEdit(e)
    setName(e.name)
    setSpecialty(e.specialty ?? '')
  }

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
      <div className="w-full space-y-4 px-4 py-4 md:px-6 lg:px-8">
        <div className="grid gap-3 md:grid-cols-2 md:items-end">
          <SegmentedControl
            label={t('health.dir.kind')}
            value={kind}
            onChange={(k) => {
              setKind(k)
              setPicked([])
              setSelecting(false)
              setQuery('')
            }}
            segments={(['doctors', 'facilities'] as const).map((k) => {
              const n = count(k)
              return { value: k, label: n === undefined ? t(`health.dir.${k}`) : `${t(`health.dir.${k}`)} (${n})` }
            })}
          />
          {entries.length > 3 ? (
            <div className="relative">
              <Search size={20} aria-hidden className="pointer-events-none absolute bottom-3.5 left-3.5 text-ink-2" />
              <TextField
                label={t(kind === 'doctors' ? 'health.dir.searchDoctors' : 'health.dir.searchFacilities')}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="[&_input]:pl-11"
              />
            </div>
          ) : null}
        </div>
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
          <RowsSkeleton rows={4} avatar />
        ) : q.isError ? (
          <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
        ) : !entries.length ? (
          <EmptyState
            icon={<Stethoscope size={28} aria-hidden />}
            title={t('health.dir.emptyTitle')}
            body={t('health.dir.emptyBody')}
          />
        ) : !shown.length ? (
          <EmptyState icon={<Search size={28} aria-hidden />} title={t('health.dir.noMatch', { q: query.trim() })} />
        ) : selecting ? (
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {shown.map((e) => (
              <li key={e.id} className="px-4 py-2">
                <Checkbox
                  label={[e.name, e.specialty].filter(Boolean).join(' · ')}
                  checked={picked.includes(e.id)}
                  onChange={(ev) => setPicked((p) => (ev.target.checked ? [...p, e.id] : p.filter((x) => x !== e.id)))}
                />
              </li>
            ))}
          </ul>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {shown.map((e) => {
              const Icon = kind === 'doctors' ? Stethoscope : Building2
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => setOpen(e)}
                    className="press hover-lift flex h-full w-full flex-col gap-3 rounded-card border border-line bg-surface p-4 text-left"
                  >
                    <span className="flex w-full items-start gap-3">
                      <span
                        className={`inline-flex size-11 shrink-0 items-center justify-center rounded-input text-on-accent ${kind === 'doctors' ? 'bg-lilac' : 'bg-sun'}`}
                      >
                        <Icon size={22} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold break-words text-ink">{e.name}</span>
                        {e.specialty ? <span className="block text-sm text-ink-2">{e.specialty}</span> : null}
                      </span>
                      <ChevronRight size={20} aria-hidden className="mt-0.5 shrink-0 text-ink-2" />
                    </span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2">
                      <span className="font-medium text-ink">{t('health.dir.visits', { n: e.visits })}</span>
                      {e.lastVisit ? (
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays size={15} aria-hidden />
                          {t('health.dir.lastOn', { date: formatDate(e.lastVisit, locale) })}
                        </span>
                      ) : null}
                    </span>
                    {e.members.length ? (
                      <span className="flex flex-wrap gap-1.5">
                        {e.members.map((n) => {
                          const m = byName.get(n)
                          return (
                            <span
                              key={n}
                              className="inline-flex items-center gap-1.5 rounded-full bg-sunken py-0.5 pr-2.5 pl-0.5 text-sm text-ink"
                            >
                              <MemberAvatar
                                name={n}
                                colorIndex={m?.colorIndex ?? 0}
                                photoUrl={m?.photoUrl ?? null}
                                size={24}
                              />
                              {n}
                            </span>
                          )
                        })}
                      </span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <DirectoryEntrySheet
        kind={kind}
        entry={open}
        members={byId}
        canEdit={isAdmin}
        onEdit={startEdit}
        onOpenChange={(o) => !o && setOpen(null)}
      />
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
