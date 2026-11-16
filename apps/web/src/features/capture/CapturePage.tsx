import { toBanglaDigits } from '@jotno/shared/digits'
import { useNavigate } from '@tanstack/react-router'
import { Camera } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { ChipGroup } from '~/components/ui/ChipGroup'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { MemberStrip } from '~/components/ui/MemberStrip'
import { Sheet } from '~/components/ui/Sheet'
import { StickyActions, StickyActionsSpacer } from '~/components/ui/StickyActions'
import { useI18n } from '~/i18n/context'
import { captureStore, useCapture } from '~/lib/capture-store'
import { useFamily } from '~/lib/queries'
import { uploadManager } from '~/lib/uploads'
import { PageStrip } from './PageStrip'

const CropEditor = lazy(() => import('./CropEditor').then((m) => ({ default: m.CropEditor })))

const HINTS = ['unsure', 'prescription', 'test_report', 'bill', 'other'] as const

export function CapturePage() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const family = useFamily()
  const { pages, editing, memberId, typeHint } = useCapture()
  const cameraRef = useRef<HTMLInputElement>(null)
  const [memberSheet, setMemberSheet] = useState(false)
  const page = pages.find((p) => p.id === editing)
  const member = family.data?.members.find((m) => m.id === memberId)
  const ready = pages.filter((p) => p.rendered)

  useEffect(() => {
    if (!pages.length) void navigate({ to: '/app' })
  }, [pages.length, navigate])

  const camera = (
    <input
      ref={cameraRef}
      type="file"
      accept="image/*"
      capture="environment"
      className="hidden"
      aria-hidden
      tabIndex={-1}
      data-testid="capture-camera-input"
      onChange={(e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (f) captureStore.addSource(f)
      }}
    />
  )

  if (page) {
    return (
      <>
        {camera}
        <Suspense fallback={<div className="min-h-dvh bg-black" />}>
          <CropEditor
            page={page}
            onDone={(patch) => {
              captureStore.updatePage(page.id, patch)
              captureStore.set({ editing: null })
            }}
            onRetake={() => {
              captureStore.removePage(page.id)
              cameraRef.current?.click()
            }}
            onCancel={() => {
              if (!page.rendered) captureStore.removePage(page.id)
              else captureStore.set({ editing: null })
            }}
          />
        </Suspense>
      </>
    )
  }

  const n = locale === 'bn' ? toBanglaDigits(ready.length) : String(ready.length)
  return (
    <>
      {camera}
      <AppBar
        title={t('capture.reviewTitle')}
        onBack={() => {
          captureStore.reset()
          void navigate({ to: '/app' })
        }}
      />
      <div className="w-full space-y-6 px-4 py-4 md:px-6 lg:px-8">
        <div className="flex items-center gap-3 rounded-card border border-line bg-surface p-3 md:max-w-md">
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
        <PageStrip
          pages={ready}
          onReorder={(ids) => captureStore.reorder(ids)}
          onOpen={(id) => captureStore.set({ editing: id })}
          onRemove={(id) => captureStore.removePage(id)}
        />
        <Button
          variant="secondary"
          block
          className="md:w-auto md:px-6"
          icon={<Camera size={20} aria-hidden />}
          onClick={() => cameraRef.current?.click()}
        >
          {t('capture.addPage')}
        </Button>
        <ChipGroup
          label={t('capture.typeHint')}
          value={(typeHint ?? 'unsure') as (typeof HINTS)[number]}
          allowDeselect={false}
          onChange={(v) => captureStore.set({ typeHint: v === 'unsure' || v === null ? null : v })}
          options={HINTS.map((h) => ({
            value: h,
            label: h === 'unsure' ? t('capture.notSure') : t(`recordType.${h}`),
          }))}
        />
        <StickyActionsSpacer />
        <StickyActions className="md:max-w-sm">
          <Button
            block
            disabled={!ready.length || !memberId}
            onClick={() => {
              if (!memberId) return
              uploadManager.enqueue({
                memberId,
                grouping: 'one',
                typeHint,
                enhanced: ready.every((p) => p.enhance),
                files: ready.map((p, i) => ({
                  name: `scan-${i + 1}.jpg`,
                  blob: p.rendered as Blob,
                  mime: 'image/jpeg',
                })),
              })
              captureStore.reset()
              toast(t(navigator.onLine ? 'upload.started' : 'offline.queued'))
              void navigate({ to: '/app' })
            }}
          >
            {t('capture.upload', { n })}
          </Button>
        </StickyActions>
      </div>
      <Sheet open={memberSheet} onOpenChange={setMemberSheet} title={t('add.forWhom')}>
        {family.data ? (
          <MemberStrip
            label={t('add.forWhom')}
            allowEveryone={false}
            members={family.data.members.map((m) => ({
              id: m.id,
              name: m.name,
              colorIndex: m.colorIndex,
              photoUrl: m.photoUrl,
            }))}
            value={memberId}
            onChange={(id) => {
              if (id) captureStore.set({ memberId: id })
              setMemberSheet(false)
            }}
          />
        ) : null}
      </Sheet>
    </>
  )
}
