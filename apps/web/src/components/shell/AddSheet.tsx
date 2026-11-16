import { formatBytes } from '@jotno/shared/format'
import type { FamilyDto } from '@jotno/shared/types/api'
import { useNavigate } from '@tanstack/react-router'
import { Camera, FileText, FlaskConical, PenLine, Pill, Receipt, ShoppingBag, Syringe, Upload } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { MemberStrip } from '~/components/ui/MemberStrip'
import { QuotaMeter } from '~/components/ui/QuotaMeter'
import { Sheet } from '~/components/ui/Sheet'
import { useI18n } from '~/i18n/context'
import { captureStore, useCapture } from '~/lib/capture-store'
import { processPickedImage } from '~/lib/image/render'
import { useUsage } from '~/lib/record-queries'
import { type UploadFile, uploadManager } from '~/lib/uploads'

export type AddAction = 'scan' | 'upload' | 'pharmacy' | 'manual' | 'vaccine'

const ROWS: { key: AddAction; icon: ReactNode }[] = [
  { key: 'scan', icon: <Camera size={24} aria-hidden /> },
  { key: 'upload', icon: <Upload size={24} aria-hidden /> },
  { key: 'pharmacy', icon: <ShoppingBag size={24} aria-hidden /> },
  { key: 'manual', icon: <PenLine size={24} aria-hidden /> },
  { key: 'vaccine', icon: <Syringe size={24} aria-hidden /> },
]

const MANUAL_TYPES = [
  { key: 'prescription', icon: <Pill size={22} aria-hidden /> },
  { key: 'test_report', icon: <FlaskConical size={22} aria-hidden /> },
  { key: 'bill', icon: <Receipt size={22} aria-hidden /> },
  { key: 'other', icon: <FileText size={22} aria-hidden /> },
] as const

const toUploadName = (f: File, i: number) => f.name || `photo-${i + 1}.jpg`

/** The "＋" sheet: member strip (required) + five large rows. Hidden inputs keep the user gesture for the camera. */
export function AddSheet({
  open,
  onOpenChange,
  family,
  myMemberId,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  family: FamilyDto | undefined
  myMemberId: string | undefined
}) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const { memberId } = useCapture()
  const cameraRef = useRef<HTMLInputElement>(null)
  const filesRef = useRef<HTMLInputElement>(null)
  const [manualOpen, setManualOpen] = useState(false)
  const [grouping, setGrouping] = useState<File[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [storageFull, setStorageFull] = useState(false)
  const [documentsUsed, setDocumentsUsed] = useState(false)
  const usage = useUsage()

  useEffect(() => {
    if (!memberId && myMemberId) captureStore.set({ memberId: myMemberId })
  }, [memberId, myMemberId])

  const member = memberId ?? myMemberId ?? null

  const startUpload = async (files: File[], mode: 'one' | 'separate') => {
    if (!member) return
    setBusy(true)
    try {
      const prepared: UploadFile[] = []
      for (const [i, f] of files.entries()) {
        if (f.type === 'application/pdf') prepared.push({ name: toUploadName(f, i), blob: f, mime: 'application/pdf' })
        else
          prepared.push({
            name: toUploadName(f, i).replace(/\.\w+$/, '.jpg'),
            blob: await processPickedImage(f),
            mime: 'image/jpeg',
          })
      }
      uploadManager.enqueue({ memberId: member, grouping: mode, typeHint: null, enhanced: true, files: prepared })
      toast(t(navigator.onLine ? 'upload.started' : 'offline.queued'))
    } catch {
      toast.error(t('upload.prepareFailed'))
    } finally {
      setBusy(false)
      setGrouping(null)
    }
  }

  const onPicked = (list: FileList | null) => {
    const files = Array.from(list ?? [])
    if (filesRef.current) filesRef.current.value = ''
    if (!files.length) return
    const tooBig = files.find(
      (f) => f.size > 40 * 1024 * 1024 || (f.type === 'application/pdf' && f.size > 20 * 1024 * 1024),
    )
    if (tooBig) {
      toast.error(t('errors.FILE_TOO_LARGE'))
      return
    }
    onOpenChange(false)
    const images = files.filter((f) => f.type !== 'application/pdf')
    if (images.length > 1) setGrouping(files)
    else void startUpload(files, 'separate')
  }

  const pick = (a: AddAction) => {
    if (!member) return
    const u = usage.data
    if ((a === 'scan' || a === 'upload') && u && u.storageLimitBytes - u.storageBytes < 1024 * 1024) {
      onOpenChange(false)
      setStorageFull(true)
      return
    }
    // a lifetime plan (Free) stops uploads once its documents are used
    if ((a === 'scan' || a === 'upload') && u?.quotaPeriod === 'lifetime' && u.aiUploads >= u.aiUploadsLimit) {
      onOpenChange(false)
      setDocumentsUsed(true)
      return
    }
    if (a === 'scan') return cameraRef.current?.click()
    if (a === 'upload') return filesRef.current?.click()
    if (a === 'manual') return setManualOpen(true)
    onOpenChange(false)
    if (a === 'pharmacy') void navigate({ to: '/app/add/pharmacy', search: { member } })
    if (a === 'vaccine') void navigate({ to: '/app/add/vaccine', search: { member } })
  }

  return (
    <>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        aria-hidden
        tabIndex={-1}
        data-testid="camera-input"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          captureStore.reset()
          captureStore.set({ memberId: member })
          captureStore.addSource(f)
          onOpenChange(false)
          void navigate({ to: '/app/capture' })
        }}
      />
      <input
        ref={filesRef}
        type="file"
        accept="image/*,application/pdf"
        multiple
        className="hidden"
        aria-hidden
        tabIndex={-1}
        data-testid="files-input"
        onChange={(e) => onPicked(e.target.files)}
      />
      <Sheet open={open} onOpenChange={onOpenChange} title={t('add.title')}>
        {family ? (
          <div className="mb-2">
            <p className="mb-1 text-sm font-medium text-ink-2">{t('add.forWhom')}</p>
            <MemberStrip
              label={t('add.forWhom')}
              allowEveryone={false}
              members={family.members.map((m) => ({
                id: m.id,
                name: m.name,
                colorIndex: m.colorIndex,
                photoUrl: m.photoUrl,
              }))}
              value={member}
              onChange={(id) => id && captureStore.set({ memberId: id })}
            />
          </div>
        ) : null}
        <ul className="-mx-4 mt-1">
          {ROWS.map((r) => (
            <li key={r.key}>
              <button
                type="button"
                onClick={() => pick(r.key)}
                className="press flex min-h-[72px] w-full items-center gap-4 px-4 py-2 text-left hover:bg-sunken"
              >
                <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-card bg-tint text-primary">
                  {r.icon}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{t(`add.${r.key}.title`)}</span>
                  <span className="block text-sm text-ink-2">{t(`add.${r.key}.body`)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
      <Sheet open={manualOpen} onOpenChange={setManualOpen} title={t('add.manualWhich')}>
        <ul className="-mx-4">
          {MANUAL_TYPES.map((m) => (
            <li key={m.key}>
              <button
                type="button"
                className="press flex min-h-14 w-full items-center gap-3 px-4 text-left font-medium hover:bg-sunken"
                onClick={() => {
                  setManualOpen(false)
                  onOpenChange(false)
                  if (member) void navigate({ to: '/app/add/manual', search: { type: m.key, member } })
                }}
              >
                <span className="text-primary">{m.icon}</span>
                {t(`recordType.${m.key}`)}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
      <Sheet
        open={storageFull}
        onOpenChange={setStorageFull}
        title={t('limits.storage.title')}
        footer={
          <Button
            block
            onClick={() => {
              setStorageFull(false)
              void navigate({ to: '/app/settings', search: { section: 'plan' } })
            }}
          >
            {t('limits.storage.action')}
          </Button>
        }
      >
        <div className="space-y-3">
          <p>{t('limits.storage.body')}</p>
          {usage.data ? (
            <QuotaMeter
              label={t('settings.storage')}
              used={Math.round(usage.data.storageBytes / 1048576)}
              limit={Math.round(usage.data.storageLimitBytes / 1048576)}
              valueLabel={t('settings.storageUsed', {
                used: formatBytes(usage.data.storageBytes, locale),
                limit: formatBytes(usage.data.storageLimitBytes, locale),
              })}
            />
          ) : null}
          <p className="text-ink-2">{t('limits.storage.hint')}</p>
        </div>
      </Sheet>
      <Sheet
        open={documentsUsed}
        onOpenChange={setDocumentsUsed}
        title={t('limits.documents.title')}
        footer={
          <Button
            block
            onClick={() => {
              setDocumentsUsed(false)
              void navigate({ to: '/app/settings/plan' })
            }}
          >
            {t('limits.documents.action')}
          </Button>
        }
      >
        <div className="space-y-3">
          <p>{t('limits.documents.body', { n: usage.data?.aiUploadsLimit ?? 0 })}</p>
          {usage.data ? (
            <QuotaMeter
              lifetime
              label={t('plan.aiReadsLifetime')}
              used={usage.data.aiUploads}
              limit={usage.data.aiUploadsLimit}
            />
          ) : null}
        </div>
      </Sheet>
      <Sheet
        open={grouping !== null}
        onOpenChange={(o) => !o && setGrouping(null)}
        title={t('upload.groupTitle', { n: grouping?.length ?? 0 })}
      >
        <div className="grid gap-3">
          <Button block loading={busy} onClick={() => grouping && void startUpload(grouping, 'one')}>
            {t('upload.groupOne')}
          </Button>
          <Button
            block
            variant="secondary"
            disabled={busy}
            onClick={() => grouping && void startUpload(grouping, 'separate')}
          >
            {t('upload.groupSeparate')}
          </Button>
        </div>
      </Sheet>
    </>
  )
}
