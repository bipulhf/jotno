import { toLocalDate } from '@jotno/shared/dates'
import type { FamilyDto } from '@jotno/shared/types/api'
import type { EpisodeDto } from '@jotno/shared/types/records'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '~/components/ui/Button'
import { DateField } from '~/components/ui/DateField'
import { MemberStrip } from '~/components/ui/MemberStrip'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { Sheet } from '~/components/ui/Sheet'
import { TextField } from '~/components/ui/TextField'
import { useT } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'

/** Create or edit an illness episode. */
export function EpisodeFormSheet({
  open,
  onOpenChange,
  family,
  defaultMember,
  episode,
  onSaved,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  family: FamilyDto
  defaultMember?: string | undefined
  episode?: EpisodeDto | undefined
  onSaved?: ((e: EpisodeDto) => void) | undefined
}) {
  const t = useT()
  const qc = useQueryClient()
  const [memberId, setMemberId] = useState(episode?.memberId ?? defaultMember ?? family.members[0]?.id ?? '')
  const [title, setTitle] = useState(episode?.title ?? '')
  const [start, setStart] = useState(episode?.startDate ?? toLocalDate(new Date()))
  const [end, setEnd] = useState<string | null>(episode?.endDate ?? null)
  const [status, setStatus] = useState<'ongoing' | 'resolved'>(episode?.status ?? 'ongoing')
  const [error, setError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const save = async () => {
    if (!title.trim()) return setError(t('errors.NAME_REQUIRED'))
    setBusy(true)
    try {
      const body = { title: title.trim(), startDate: start, endDate: end, status }
      const e = episode
        ? await api.patch<EpisodeDto>(`/episodes/${episode.id}`, body)
        : await api.post<EpisodeDto>('/episodes', { ...body, memberId })
      await qc.invalidateQueries({ queryKey: ['records'] })
      onSaved?.(e)
      onOpenChange(false)
    } catch (err) {
      setError(errorMessage(err, t))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={episode ? t('records.episode.edit') : t('records.episode.new')}
      footer={
        <Button block loading={busy} loadingLabel={t('action.saving')} onClick={save}>
          {t('action.save')}
        </Button>
      }
    >
      <div className="space-y-5">
        {episode ? null : (
          <MemberStrip
            label={t('add.forWhom')}
            allowEveryone={false}
            members={family.members.map((m) => ({
              id: m.id,
              name: m.name,
              colorIndex: m.colorIndex,
              photoUrl: m.photoUrl,
            }))}
            value={memberId}
            onChange={(id) => id && setMemberId(id)}
          />
        )}
        <TextField
          label={t('records.episode.title')}
          hint={t('records.episode.titleHint')}
          value={title}
          error={error}
          onChange={(e) => setTitle(e.target.value)}
        />
        <DateField label={t('records.episode.start')} value={start} onChange={(v) => v && setStart(v)} />
        <SegmentedControl
          label={t('records.episode.statusLabel')}
          size="sm"
          value={status}
          onChange={setStatus}
          segments={[
            { value: 'ongoing', label: t('records.episode.status.ongoing') },
            { value: 'resolved', label: t('records.episode.status.resolved') },
          ]}
        />
        {status === 'resolved' ? <DateField label={t('records.episode.end')} value={end} onChange={setEnd} /> : null}
      </div>
    </Sheet>
  )
}
