import { addMonths, toLocalDate } from '@jotno/shared/dates'
import { formatDate, formatTime } from '@jotno/shared/format'
import type { CreatedShareDto, ShareExpiry } from '@jotno/shared/types/sharing'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { Copy, Lock, Share2 } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { RecordListSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { ChoiceChip } from '~/components/ui/Chip'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { RECORD_ICON, type RecordKind } from '~/components/ui/RecordCard'
import { Skeleton } from '~/components/ui/Skeleton'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { useMember } from '~/lib/queries'
import { rk, useEpisodes, useRecordList, useUsage } from '~/lib/record-queries'
import { recordTitle } from '../records/record-display'
import { sharesKey } from './queries'
import { StepIndicator } from './StepIndicator'

const QrCode = lazy(async () => ({ default: (await import('~/components/ui/QrCode')).QrCode }))
const EXPIRIES: ShareExpiry[] = ['1h', '24h', '7d']
/** Tablet and laptop: the actions end the card on the right instead of a full-width bar. */
const ACTIONS = 'md:border-t md:border-line md:pt-6'
const ROW = 'flex flex-col gap-2 md:flex-row md:items-center md:justify-end md:gap-3'
const MAIN = 'md:w-auto md:min-w-60'

/** Share with a doctor (01 §9, 02 §6.13): pick records → summary and expiry → link + QR. */
export function ShareFlow({
  memberId,
  recordId,
  episodeId,
}: {
  memberId: string
  recordId?: string | undefined
  episodeId?: string | undefined
}) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const qc = useQueryClient()
  const member = useMember(memberId)
  const list = useRecordList({ member: memberId }, 50)
  const episodes = useEpisodes(memberId)
  const usage = useUsage()
  const [step, setStep] = useState(1)
  const [picked, setPicked] = useState<string[] | null>(null)
  const [summary, setSummary] = useState(true)
  const [expiry, setExpiry] = useState<ShareExpiry>('24h')
  const [busy, setBusy] = useState(false)
  const [made, setMade] = useState<CreatedShareDto | null>(null)
  // every record of the member is offered, page by page
  useEffect(() => {
    if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage()
  }, [list.hasNextPage, list.isFetchingNextPage, list.fetchNextPage])
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.items) ?? [], [list.data])
  const quotaLeft = usage.data ? Math.max(0, usage.data.aiQuestionsLimit - usage.data.aiQuestions) : null

  // Preselect (01 §9): this record, this illness, or the last 6 months shared with the family.
  useEffect(() => {
    if (picked !== null || !list.data || list.hasNextPage) return
    const since = addMonths(toLocalDate(new Date()), -6)
    setPicked(
      recordId
        ? [recordId]
        : episodeId
          ? items.filter((r) => r.episode?.id === episodeId).map((r) => r.id)
          : items.filter((r) => r.visibility === 'family' && (r.recordDate ?? '') >= since).map((r) => r.id),
    )
  }, [list.data, list.hasNextPage, items, picked, recordId, episodeId])
  useEffect(() => {
    if (quotaLeft === 0) setSummary(false)
  }, [quotaLeft])

  const sel = picked ?? []
  const toggle = (id: string, on: boolean) => setPicked(on ? [...sel, id] : sel.filter((x) => x !== id))
  const back = () =>
    step > 1 && step < 3
      ? setStep(step - 1)
      : router.history.length > 1
        ? router.history.back()
        : void navigate({ to: '/app/family/$memberId', params: { memberId } })

  const create = async () => {
    setBusy(true)
    try {
      const r = await api.post<CreatedShareDto>('/shares', {
        memberId,
        recordIds: sel,
        includeSummary: summary,
        expiresIn: expiry,
      })
      setMade(r)
      setStep(3)
      await qc.invalidateQueries({ queryKey: sharesKey(memberId) })
      if (summary) await qc.invalidateQueries({ queryKey: rk.usage })
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }

  const expiresAt = made ? new Date(made.share.expiresAt) : null
  return (
    <>
      <AppBar title={t('share.title', { name: member.data?.name ?? '' })} onBack={step === 3 ? undefined : back} />
      {/* phone: full width; tablet and laptop: one centred card so rows and buttons don't stretch */}
      <div className="w-full space-y-5 px-4 py-4 md:mx-6 md:my-6 md:w-auto md:space-y-6 md:rounded-panel md:border md:border-line md:bg-surface md:p-8 lg:mx-8">
        <StepIndicator step={step} labels={[t('share.step.records'), t('share.step.summary'), t('share.step.link')]} />
        {step === 1 ? (
          list.isPending ? (
            <RecordListSkeleton rows={4} />
          ) : list.isError ? (
            <ErrorState message={errorMessage(list.error, t)} onRetry={() => void list.refetch()} />
          ) : !items.length ? (
            <EmptyState title={t('share.noRecords')} body={t('share.noRecordsBody')} />
          ) : (
            <>
              <div className="space-y-2">
                <h2 className="font-heading text-lg font-semibold">{t('share.pickTitle')}</h2>
                <p className="text-ink-2">{t('share.pickHint')}</p>
              </div>
              {episodes.data?.length ? (
                <fieldset className="min-w-0 space-y-2">
                  <legend className="text-sm font-medium text-ink-2">{t('share.byIllness')}</legend>
                  <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
                    {episodes.data.map((ep) => {
                      const ids = items.filter((r) => r.episode?.id === ep.id).map((r) => r.id)
                      const on = ids.length > 0 && ids.every((id) => sel.includes(id))
                      return (
                        <ChoiceChip
                          key={ep.id}
                          selected={on}
                          disabled={!ids.length}
                          onClick={() =>
                            setPicked(on ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])])
                          }
                        >
                          {ep.title}
                        </ChoiceChip>
                      )
                    })}
                  </div>
                </fieldset>
              ) : null}
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-ink-2" aria-live="polite">
                  {t('share.pickedCount', { n: sel.length })}
                </p>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setPicked(sel.length === items.length ? [] : items.map((r) => r.id))}
                >
                  {sel.length === items.length ? t('share.none') : t('share.all')}
                </Button>
              </div>
              <ul className="divide-y divide-line rounded-card border border-line bg-surface px-4">
                {items.map((r) => {
                  const Icon = RECORD_ICON[(r.isImaging ? 'imaging' : r.type) as RecordKind]
                  return (
                    <li key={r.id}>
                      <Checkbox
                        checked={sel.includes(r.id)}
                        onChange={(e) => toggle(r.id, e.target.checked)}
                        label={
                          <span className="flex items-start gap-2">
                            <Icon size={20} aria-hidden className="mt-0.5 shrink-0 text-ink-2" />
                            <span className="min-w-0">
                              <span className="block font-medium break-words">{recordTitle(r, t)}</span>
                              <span className="block text-sm text-ink-2">
                                {[
                                  r.recordDate ? formatDate(r.recordDate, locale) : t('records.noDate'),
                                  r.visibility === 'private' ? t('member.private') : null,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                                {r.visibility === 'private' ? (
                                  <Lock size={14} aria-hidden className="ml-1 inline align-[-2px]" />
                                ) : null}
                              </span>
                            </span>
                          </span>
                        }
                      />
                    </li>
                  )
                })}
              </ul>
              <StickyActionsSpacer />
              <StickyActions className={ACTIONS}>
                <div className={ROW}>
                  <Button block className={MAIN} disabled={!sel.length} onClick={() => setStep(2)}>
                    {t('share.next', { n: sel.length })}
                  </Button>
                </div>
              </StickyActions>
            </>
          )
        ) : null}
        {step === 2 ? (
          <>
            <section className="space-y-2 rounded-card border border-line bg-surface p-4">
              <Checkbox
                checked={summary}
                disabled={quotaLeft === 0}
                onChange={(e) => setSummary(e.target.checked)}
                label={
                  <span>
                    <span className="block font-medium">{t('share.summary')}</span>
                    <span className="block text-sm text-ink-2">
                      {quotaLeft === 0 ? t('share.summaryNoQuota') : t('share.summaryHint', { n: quotaLeft ?? '…' })}
                    </span>
                  </span>
                }
              />
            </section>
            <fieldset className="min-w-0 space-y-2">
              <legend className="font-medium">{t('share.expiry')}</legend>
              <div className="grid grid-cols-3 gap-2">
                {EXPIRIES.map((x) => (
                  <ChoiceChip
                    key={x}
                    selected={expiry === x}
                    className="justify-center px-2 whitespace-nowrap"
                    onClick={() => setExpiry(x)}
                  >
                    {t(`share.expiries.${x}`)}
                  </ChoiceChip>
                ))}
              </div>
              <p className="text-sm text-ink-2">{t('share.expiryHint')}</p>
            </fieldset>
            <StickyActionsSpacer />
            <StickyActions className={ACTIONS}>
              <div className={ROW}>
                {/* phones go back with the top bar; on a wide screen the way back sits beside the next step */}
                <Button variant="ghost" className="hidden md:inline-flex" onClick={() => setStep(1)}>
                  {t('action.back')}
                </Button>
                <Button
                  block
                  className={MAIN}
                  loading={busy}
                  loadingLabel={t('share.creating')}
                  onClick={() => void create()}
                >
                  {t('share.create')}
                </Button>
              </div>
            </StickyActions>
          </>
        ) : null}
        {step === 3 && made && expiresAt ? (
          <>
            {/* phone: one centred column; wide screens: the code on the left, the link on the right */}
            <div className="space-y-5 md:grid md:grid-cols-[auto_minmax(0,1fr)] md:gap-x-8 md:gap-y-5 md:space-y-0">
              <div className="space-y-2 text-center md:col-start-2 md:row-start-1 md:self-end md:text-left">
                <h2 className="font-heading text-lg font-semibold md:text-xl">{t('share.ready')}</h2>
                <p className="text-ink-2">{t('share.scanHint')}</p>
              </div>
              <div className="flex flex-col items-center gap-3 md:col-start-1 md:row-span-2 md:row-start-1 md:rounded-card md:border md:border-line md:p-4">
                <Suspense fallback={<Skeleton className="size-[260px] rounded-card" />}>
                  <QrCode value={made.url} size={260} label={t('share.qrLabel')} />
                </Suspense>
                <p className="text-center text-sm font-medium text-ink-2">
                  {t('share.expiresAt', {
                    time: `${formatDate(expiresAt, locale, 'dayMonth')}, ${formatTime(expiresAt, locale)}`,
                  })}
                </p>
              </div>
              <div className="space-y-2 md:col-start-2">
                <label htmlFor="share-url" className="font-medium">
                  {t('share.link')}
                </label>
                <input
                  id="share-url"
                  readOnly
                  value={made.url}
                  onFocus={(e) => e.currentTarget.select()}
                  className="block min-h-12 w-full rounded-input border border-line-strong bg-sunken px-3 text-sm text-ink"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    icon={<Copy size={20} aria-hidden />}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(made.url)
                        toast.success(t('share.copied'))
                      } catch {
                        toast.error(t('share.copyFailed'))
                      }
                    }}
                  >
                    {t('share.copy')}
                  </Button>
                  <Button
                    variant="secondary"
                    icon={<Share2 size={20} aria-hidden />}
                    onClick={async () => {
                      if (!navigator.share) {
                        await navigator.clipboard?.writeText(made.url).catch(() => {})
                        toast.success(t('share.copied'))
                        return
                      }
                      await navigator
                        .share({ title: t('share.shareTitle', { name: member.data?.name ?? '' }), url: made.url })
                        .catch(() => {})
                    }}
                  >
                    {t('share.send')}
                  </Button>
                </div>
                {made.share.includeSummary ? <p className="text-sm text-ink-2">{t('share.summaryPending')}</p> : null}
              </div>
            </div>
            <StickyActionsSpacer />
            <StickyActions className={ACTIONS}>
              <div className={ROW}>
                <Button
                  block
                  className={MAIN}
                  onClick={() => void navigate({ to: '/app/family/$memberId', params: { memberId } })}
                >
                  {t('share.done')}
                </Button>
              </div>
            </StickyActions>
          </>
        ) : null}
      </div>
    </>
  )
}
