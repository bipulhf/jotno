import { Check, RotateCw, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useT } from '~/i18n/context'
import type { CapturePage } from '~/lib/capture-store'
import { cn } from '~/lib/cn'
import { loadBitmap, type Rotation, renderPage, suggestCrop, thumbUrl } from '~/lib/image/render'
import { type Rect, scanEnhance } from '~/lib/image/scan'

type Handle = 'tl' | 'tr' | 'bl' | 'br'
const MIN = 0.12

/** Full-screen crop & rotate with a scanner "Enhance" preview (dark image area, bottom toolbar). */
export function CropEditor({
  page,
  onDone,
  onRetake,
  onCancel,
}: {
  page: CapturePage
  onDone: (p: Partial<CapturePage>) => void
  onRetake: () => void
  onCancel: () => void
}) {
  const t = useT()
  const [bmp, setBmp] = useState<ImageBitmap | null>(null)
  const [rect, setRect] = useState<Rect | null>(page.crop)
  const [rotation, setRotation] = useState<Rotation>(page.rotation)
  const [enhance, setEnhance] = useState(page.enhance)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState({ w: 0, h: 0 })
  const drag = useRef<{ h: Handle; startX: number; startY: number; start: Rect } | null>(null)

  useEffect(() => {
    let alive = true
    void loadBitmap(page.source).then((b) => {
      if (!alive) return b.close()
      setBmp(b)
      if (!page.crop) setRect(suggestCrop(b).rect)
    })
    return () => {
      alive = false
    }
  }, [page.source, page.crop])

  // low-res preview of the whole image, enhanced when the toggle is on
  useEffect(() => {
    if (!bmp) return
    const s = Math.min(1, 900 / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * s)
    c.height = Math.round(bmp.height * s)
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.drawImage(bmp, 0, 0, c.width, c.height)
    if (enhance) {
      const img = ctx.getImageData(0, 0, c.width, c.height)
      scanEnhance({ data: img.data, width: img.width, height: img.height })
      ctx.putImageData(img, 0, 0)
    }
    setPreview(c.toDataURL('image/jpeg', 0.8))
  }, [bmp, enhance])

  // measure the image area so the frame hugs the picture (no black bands inside the crop)
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-attach once the editor renders
  useEffect(() => {
    const el = areaRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setArea({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [bmp, rect === null])

  if (!bmp || !rect) {
    return <div className="flex min-h-dvh items-center justify-center bg-black text-white">{t('state.loading')}</div>
  }

  const W = bmp.width
  const H = bmp.height
  // rotated 90/270: the visual box is H×W, so fit the swapped size, then lay out unrotated
  const sideways = rotation === 90 || rotation === 270
  const fit = Math.min(area.w / (sideways ? H : W), area.h / (sideways ? W : H)) || 0
  const frameW = Math.floor(W * fit)
  const frameH = Math.floor(H * fit)
  const toPct = (r: Rect) => ({
    left: `${(r.x / W) * 100}%`,
    top: `${(r.y / H) * 100}%`,
    width: `${(r.w / W) * 100}%`,
    height: `${(r.h / H) * 100}%`,
  })

  const onDown = (h: Handle) => (e: React.PointerEvent) => {
    e.preventDefault()
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { h, startX: e.clientX, startY: e.clientY, start: rect }
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    const frame = frameRef.current
    if (!d || !frame) return
    // pointer delta in screen space → image space (undo the visual rotation; layout size ignores transforms)
    let sx = e.clientX - d.startX
    let sy = e.clientY - d.startY
    if (rotation === 90) [sx, sy] = [sy, -sx]
    else if (rotation === 180) [sx, sy] = [-sx, -sy]
    else if (rotation === 270) [sx, sy] = [-sy, sx]
    const dx = (sx / frame.offsetWidth) * W
    const dy = (sy / frame.offsetHeight) * H
    let { x, y, w, h } = d.start
    const minW = W * MIN
    const minH = H * MIN
    if (d.h === 'tl' || d.h === 'bl') {
      const nx = Math.min(Math.max(0, x + dx), x + w - minW)
      w += x - nx
      x = nx
    } else w = Math.min(Math.max(minW, w + dx), W - x)
    if (d.h === 'tl' || d.h === 'tr') {
      const ny = Math.min(Math.max(0, y + dy), y + h - minH)
      h += y - ny
      y = ny
    } else h = Math.min(Math.max(minH, h + dy), H - y)
    setRect({ x, y, w, h })
  }

  const use = async () => {
    setBusy(true)
    try {
      const rendered = await renderPage({ bitmap: bmp, crop: rect, rotation, enhance })
      const thumb = await thumbUrl(rendered)
      if (page.thumb) URL.revokeObjectURL(page.thumb)
      onDone({ crop: rect, rotation, enhance, rendered, thumb })
    } finally {
      setBusy(false)
    }
  }

  const tool =
    'press flex min-h-14 min-w-16 flex-col items-center justify-center gap-1 rounded-card px-2 text-sm leading-tight font-medium'
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0b1214]">
      <div className="flex items-center justify-between px-2 pt-[max(8px,env(safe-area-inset-top))]">
        <button
          type="button"
          aria-label={t('action.cancel')}
          onClick={onCancel}
          className="press inline-flex size-12 items-center justify-center rounded-full text-white"
        >
          <X size={24} aria-hidden />
        </button>
        <h1 className="font-heading text-md font-semibold text-white">{t('capture.cropTitle')}</h1>
        <span className="w-12" />
      </div>
      <div ref={areaRef} className="m-6 flex min-h-0 flex-1 items-center justify-center">
        <div
          ref={frameRef}
          className="relative shrink-0 touch-none select-none"
          style={{ width: frameW, height: frameH, transform: `rotate(${rotation}deg)` }}
          onPointerMove={onMove}
          onPointerUp={() => {
            drag.current = null
          }}
        >
          <div className="absolute inset-0 overflow-hidden">
            {preview ? (
              <img
                src={preview}
                alt={t('capture.pageImage')}
                className="block size-full object-contain"
                draggable={false}
              />
            ) : null}
            <div
              className="pointer-events-none absolute border-2 border-white shadow-[0_0_0_9999px_rgb(0_0_0/0.55)]"
              style={toPct(rect)}
            />
          </div>
          {(['tl', 'tr', 'bl', 'br'] as Handle[]).map((h) => {
            const cx = h.endsWith('l') ? rect.x : rect.x + rect.w
            const cy = h.startsWith('t') ? rect.y : rect.y + rect.h
            return (
              <button
                key={h}
                type="button"
                aria-label={t(`capture.handle.${h}`)}
                onPointerDown={onDown(h)}
                className="absolute flex size-12 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center"
                style={{ left: `${(cx / W) * 100}%`, top: `${(cy / H) * 100}%` }}
              >
                <span className="size-6 rounded-full border-[3px] border-white bg-primary shadow" />
              </button>
            )
          })}
        </div>
      </div>
      <div className="grid grid-cols-4 gap-1 px-2 pt-2 pb-[max(12px,env(safe-area-inset-bottom))]">
        <button
          type="button"
          className={cn(tool, 'text-white')}
          onClick={() => setRotation(((rotation + 90) % 360) as Rotation)}
        >
          <RotateCw size={22} aria-hidden />
          {t('capture.rotate')}
        </button>
        <button
          type="button"
          aria-pressed={enhance}
          className={cn(tool, enhance ? 'bg-white text-black' : 'text-white')}
          onClick={() => setEnhance((x) => !x)}
        >
          <Sparkles size={22} aria-hidden />
          {t('capture.enhance')}
        </button>
        <button type="button" className={cn(tool, 'text-white')} onClick={onRetake}>
          <X size={22} aria-hidden />
          {t('capture.retake')}
        </button>
        <button
          type="button"
          disabled={busy}
          className={cn(tool, 'bg-primary font-semibold text-on-primary disabled:opacity-80')}
          onClick={use}
        >
          <Check size={22} aria-hidden />
          {busy ? t('capture.processing') : t('capture.usePage')}
        </button>
      </div>
    </div>
  )
}
