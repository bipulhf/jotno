import { toLocalDate } from '@jotno/shared/dates'
import type { RecordDetailDto } from '@jotno/shared/types/records'
import type { ConfirmResult, ReviewDto } from '@jotno/shared/types/review'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Eye, EyeOff, RefreshCw, Save, Trash2 } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { FormSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { ChipGroup } from '~/components/ui/ChipGroup'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { DateField } from '~/components/ui/DateField'
import { ErrorState } from '~/components/ui/ErrorState'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { MemberStrip } from '~/components/ui/MemberStrip'
import { OverflowMenu } from '~/components/ui/OverflowMenu'
import { Sheet } from '~/components/ui/Sheet'
import { Skeleton } from '~/components/ui/Skeleton'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { EpisodeFormSheet } from '~/features/records/EpisodeFormSheet'
import { RecordFields } from '~/features/records/RecordFields'
import { type RecordFormState, stateToDetails } from '~/features/records/RecordForm'
import { useIsDesktop } from '~/hooks/use-media-query'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { FEATURES } from '~/lib/features'
import { haptic } from '~/lib/haptics'
import { useFamily } from '~/lib/queries'
import { ReminderSetupSheet } from '../reminders/ReminderSetupSheet'
import { EpisodeSuggestSheet } from './PostConfirmSheets'
import { ReviewBanners } from './ReviewBanners'
import { stateFromDraft } from './review-state'

const FileViewer = lazy(() => import('~/components/ui/FileViewer').then((m) => ({ default: m.FileViewer })))
const TYPES = ['prescription', 'test_report', 'bill', 'other'] as const

export function ReviewPage({ recordId }: { recordId: string }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const family = useFamily()
  const isDesktop = useIsDesktop()
  const q = useQuery({
    queryKey: ['review', recordId],
    queryFn: () => api.get<ReviewDto>(`/review/${recordId}`),
    refetchInterval: (x) => (x.state.data?.status === 'processing' ? 3000 : false),
  })
  const [s, setS] = useState<RecordFormState | null>(null)
  const [hideImage, setHideImage] = useState(false)
  const [busy, setBusy] = useState(false)
  const [memberSheet, setMemberSheet] = useState(false)
  const [del, setDel] = useState(false)
  const [result, setResult] = useState<ConfirmResult | null>(null)
  const [newEpisode, setNewEpisode] = useState(false)
  // post-confirm steps: reminders first (when the prescription has any), then "add to an illness"
  const [step, setStep] = useState<'reminders' | 'episode' | null>(null)
  const confirmed = useQuery({
    queryKey: ['records', 'detail', recordId, 'after-confirm'],
    enabled: step === 'reminders',
    queryFn: () => api.get<RecordDetailDto>(`/records/${recordId}`),
  })
  const data = q.data
  const draft = data?.draft ?? null

  useEffect(() => {
    if (data && !s && data.status !== 'processing') setS(stateFromDraft(data.draft, data.memberId))
  }, [data, s])

  const set = <K extends keyof RecordFormState>(k: K, v: RecordFormState[K]) => setS((x) => (x ? { ...x, [k]: v } : x))
  const member = family.data?.members.find((m) => m.id === s?.memberId)
  // name on the paper names another family member → offer them in one tap
  const docName = draft?.warnings.nameMismatch?.docName.toLowerCase() ?? ''
  const nameMatch = docName
    ? (family.data?.members.find(
        (m) =>
          m.id !== s?.memberId &&
          m.name.length >= 3 &&
          docName.split(/\s+/).includes((m.name.toLowerCase().split(/\s+/)[0] ?? '').trim()),
      ) ?? null)
    : null
  const firstName = (n: string) => n.toLowerCase().split(/\s+/)[0] ?? ''
  const mismatchResolved = Boolean(member && docName.split(/\s+/).includes(firstName(member.name)))
  const checkPaths = new Set((draft?.checks ?? []).map((c) => c.path))
  const needsCheck = (p: string) => checkPaths.has(p)

  const labelFor = (path: string) => {
    if (path === 'documentDate') return t('records.date')
    if (path.startsWith('doctor')) return t('records.doctor')
    if (path.startsWith('patient')) return t('review.patientName')
    if (path.startsWith('bill')) return t('records.bill.total')
    const m = /^(medicines|tests)\.(\d+)$/.exec(path)
    if (m?.[1] === 'medicines') {
      const md = s?.medicines[Number(m[2])]
      const name = md?.brand ? `${md.brand}${md.strength ? ` ${md.strength}` : ''}` : (md?.rawText ?? '')
      return t('review.checkMedicine', { name })
    }
    if (m?.[1] === 'tests') return t('review.checkTest', { name: s?.tests[Number(m[2])]?.rawName ?? '' })
    return path
  }
  const jump = (path: string) => {
    const id =
      path === 'documentDate' ? 'review-date' : /^medicines\.\d+$/.test(path) ? `medicine-${path.split('.')[1]}` : null
    const el = id ? document.querySelector(`[data-testid="${id}"], #${id}`) : null
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    ;(el?.querySelector('input') as HTMLInputElement | null)?.focus({ preventScroll: true })
  }

  const done = async (episodeId?: string) => {
    if (episodeId) await api.patch(`/records/${recordId}`, { episodeId }).catch(() => {})
    await qc.invalidateQueries({ queryKey: ['inbox'] })
    await qc.invalidateQueries({ queryKey: ['records'] })
    toast.success(t('review.confirmed'))
    await navigate({ to: '/app/records/$recordId', params: { recordId }, replace: true })
  }

  const confirm = async () => {
    if (!s) return
    setBusy(true)
    try {
      const r = await api.post<ConfirmResult>(`/review/${recordId}/confirm`, {
        memberId: s.memberId,
        type: s.type,
        recordDate: s.recordDate,
        title: s.title || null,
        notes: s.notes || null,
        details: stateToDetails(s),
      })
      haptic(10)
      setResult(r)
      if (FEATURES.reminderSuggestions && r.suggestedReminders.length) return setStep('reminders')
      if (r.episodeSuggestions.length) return setStep('episode')
      await done()
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }

  const act = async (fn: () => Promise<unknown>, msg: string, to: 'inbox' | 'record') => {
    try {
      await fn()
      await qc.invalidateQueries({ queryKey: ['inbox'] })
      toast.success(msg)
      if (to === 'inbox') await navigate({ to: '/app/review', replace: true })
      else await navigate({ to: '/app/records/$recordId', params: { recordId }, replace: true })
    } catch (e) {
      toast.error(errorMessage(e, t))
    }
  }

  const saveFile = () => void act(() => api.post(`/review/${recordId}/file-only`), t('review.savedFile'), 'record')
  const retry = () => void act(() => api.post(`/review/${recordId}/retry`), t('review.retrying'), 'inbox')
  const overflow = (
    <OverflowMenu
      items={[
        {
          key: 'file',
          label: t('review.saveFileOnly'),
          icon: <Save size={20} aria-hidden />,
          onSelect: saveFile,
        },
        {
          key: 'retry',
          label: t('review.retry'),
          icon: <RefreshCw size={20} aria-hidden />,
          onSelect: retry,
        },
        {
          key: 'del',
          label: t('action.delete'),
          icon: <Trash2 size={20} aria-hidden />,
          destructive: true,
          onSelect: () => setDel(true),
        },
      ]}
    />
  )

  return (
    <>
      <AppBar
        title={data?.status === 'failed' ? t('review.failedTitle') : t('review.screenTitle')}
        onBack={() => void navigate({ to: '/app/review' })}
        overflow={data && data.status !== 'processing' ? overflow : null}
      />
      {q.isPending || family.isPending ? (
        <div className="space-y-4 p-4">
          <Skeleton className="h-60 rounded-card" />
          <FormSkeleton fields={4} />
        </div>
      ) : q.isError || !data ? (
        <div className="p-4">
          <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
        </div>
      ) : data.status === 'processing' ? (
        <div className="mx-auto max-w-md space-y-3 p-6 text-center" role="status">
          <RefreshCw size={28} aria-hidden className="mx-auto animate-spin text-primary" />
          <p className="font-semibold">{t('review.reading')}</p>
          <p className="text-ink-2">{t('review.readingBody')}</p>
        </div>
      ) : s ? (
        <div className="w-full lg:grid lg:grid-cols-2 lg:gap-6 lg:px-8">
          <div className="lg:sticky lg:top-16 lg:self-start lg:py-4">
            <div className={cn('px-4 pt-3 lg:px-0', hideImage && 'pb-1')}>
              {hideImage ? null : (
                <Suspense fallback={<Skeleton className="h-60 rounded-card" />}>
                  <FileViewer files={data.files} title={t('review.screenTitle')} tall={isDesktop} />
                </Suspense>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="mt-1 lg:hidden"
                icon={hideImage ? <Eye size={18} aria-hidden /> : <EyeOff size={18} aria-hidden />}
                onClick={() => setHideImage((x) => !x)}
              >
                {hideImage ? t('review.showImage') : t('review.hideImage')}
              </Button>
            </div>
          </div>
          <div className="w-full space-y-6 px-4 py-4 md:px-6 lg:px-0">
            {data.status === 'failed' ? (
              <div className="space-y-2">
                <ErrorState message={t('review.failedBody')} />
                <div className="grid gap-2">
                  <Button variant="secondary" block icon={<RefreshCw size={18} aria-hidden />} onClick={retry}>
                    {t('review.retry')}
                  </Button>
                  <Button variant="ghost" block icon={<Save size={18} aria-hidden />} onClick={saveFile}>
                    {t('review.saveFileOnly')}
                  </Button>
                </div>
                <p className="text-sm text-ink-2">{t('review.manualHint')}</p>
              </div>
            ) : null}
            {draft ? (
              <ReviewBanners
                draft={draft}
                memberName={member?.name ?? ''}
                labelFor={labelFor}
                onJump={jump}
                onChangeMember={() => setMemberSheet(true)}
                onRevertType={() => set('type', draft.modelType === s.type ? 'other' : s.type)}
                nameMatch={nameMatch}
                hideMismatch={mismatchResolved}
                onUseMember={(id) => set('memberId', id)}
              />
            ) : null}
            <div className="flex items-center gap-3 rounded-card border border-line bg-surface p-3">
              {member ? (
                <MemberAvatar name={member.name} colorIndex={member.colorIndex} photoUrl={member.photoUrl} size={40} />
              ) : null}
              <p className="min-w-0 flex-1">
                <span className="block text-sm text-ink-2">{t('capture.forMember')}</span>
                <span className="block font-semibold">{member?.name}</span>
              </p>
              <Button variant="ghost" size="sm" onClick={() => setMemberSheet(true)}>
                {t('capture.change')}
              </Button>
            </div>
            <div
              id="review-date"
              className={cn(needsCheck('documentDate') && 'rounded-card bg-amber-bg p-3 ring-1 ring-amber/40')}
            >
              <DateField
                label={t('records.date')}
                value={s.recordDate}
                onChange={(v) => v && set('recordDate', v)}
                quickChips
                max={toLocalDate(new Date())}
                hint={draft?.documentDateRaw ? t('review.asWritten', { raw: draft.documentDateRaw }) : undefined}
              />
            </div>
            <ChipGroup
              label={t('records.whatIsThis')}
              value={s.type}
              allowDeselect={false}
              onChange={(v) => v && set('type', v)}
              options={TYPES.map((x) => ({ value: x, label: t(`recordType.${x}`) }))}
            />
            <RecordFields state={s} set={set} needsCheck={needsCheck} />
            <StickyActionsSpacer />
            <StickyActions withNav className="md:max-w-sm">
              <Button block loading={busy} loadingLabel={t('action.saving')} onClick={confirm}>
                {data.status === 'failed' ? t('review.saveManual') : t('review.confirm')}
              </Button>
            </StickyActions>
          </div>
        </div>
      ) : null}

      <Sheet open={memberSheet} onOpenChange={setMemberSheet} title={t('review.changeMember')}>
        {family.data && s ? (
          <MemberStrip
            label={t('add.forWhom')}
            allowEveryone={false}
            members={family.data.members.map((m) => ({
              id: m.id,
              name: m.name,
              colorIndex: m.colorIndex,
              photoUrl: m.photoUrl,
            }))}
            value={s.memberId}
            onChange={(id) => {
              if (id) set('memberId', id)
              setMemberSheet(false)
            }}
          />
        ) : null}
      </Sheet>
      {confirmed.data ? (
        <ReminderSetupSheet
          open={step === 'reminders'}
          onOpenChange={(o) => {
            if (!o && step === 'reminders') setStep(null)
          }}
          recordId={recordId}
          memberId={confirmed.data.memberId}
          medicines={confirmed.data.medicines.map((m) => ({
            id: m.id,
            name: m.brand ? `${m.brand}${m.strength ? ` ${m.strength}` : ''}` : m.rawText,
            dosePattern: m.dosePattern,
            endDate: m.endDate,
            isContinuing: m.isContinuing,
            stoppedOn: m.stoppedOn,
            timing: m.timing,
          }))}
          followUp={
            confirmed.data.details.followUp?.dueDate ? { dueDate: confirmed.data.details.followUp.dueDate } : null
          }
          onDone={() => {
            if (result?.episodeSuggestions.length) setStep('episode')
            else void done()
          }}
        />
      ) : null}
      <EpisodeSuggestSheet
        result={result}
        open={step === 'episode' && Boolean(result?.episodeSuggestions.length) && !newEpisode}
        onPick={(id) => void done(id)}
        onCreate={() => setNewEpisode(true)}
        onSkip={() => void done()}
      />
      {family.data && s ? (
        <EpisodeFormSheet
          open={newEpisode}
          onOpenChange={(o) => (o ? setNewEpisode(true) : void done())}
          family={family.data}
          defaultMember={s.memberId}
          onSaved={(e) => void done(e.id)}
        />
      ) : null}
      <ConfirmSheet
        open={del}
        onOpenChange={setDel}
        title={t('review.deleteTitle')}
        body={t('review.deleteBody')}
        confirmLabel={t('action.delete')}
        destructive
        onConfirm={() => act(() => api.delete(`/records/${recordId}`), t('records.delete.done'), 'inbox')}
      />
    </>
  )
}
