import { toBanglaDigits } from '@jotno/shared/digits'
import { ChevronLeft, ChevronRight, Download, Maximize2, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { fileSrc } from '~/lib/record-queries'
import { IconButton } from './IconButton'

export type ViewerFile = { id: string; ready: boolean; width: number | null; height: number | null }

/** One page with double-tap / pinch zoom and pan. */
function ZoomImage({ file, alt, active }: { file: ViewerFile; alt: string; active: boolean }) {
  const [scale, setScale] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ dist: number; scale: number } | null>(null)
  const pan = useRef<{ x: number; y: number; px: number; py: number } | null>(null)
  const lastTap = useRef(0)
  useEffect(() => {
    if (!active) {
      setScale(1)
      setPos({ x: 0, y: 0 })
    }
  }, [active])
  const dist = () => {
    const [a, b] = [...pointers.current.values()]
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }
  return (
    <div
      className="flex size-full items-center justify-center overflow-hidden"
      style={{ touchAction: scale > 1 ? 'none' : 'pan-x pan-y' }}
      onPointerDown={(e) => {
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (pointers.current.size === 2) pinch.current = { dist: dist(), scale }
        else if (scale > 1) pan.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y }
        const now = Date.now()
        if (now - lastTap.current < 280 && pointers.current.size === 1) {
          setScale((s) => (s > 1 ? 1 : 2.5))
          setPos({ x: 0, y: 0 })
        }
        lastTap.current = now
      }}
      onPointerMove={(e) => {
        if (!pointers.current.has(e.pointerId)) return
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (pinch.current && pointers.current.size === 2)
          setScale(Math.min(5, Math.max(1, (pinch.current.scale * dist()) / pinch.current.dist)))
        else if (pan.current && scale > 1)
          setPos({ x: pan.current.px + e.clientX - pan.current.x, y: pan.current.py + e.clientY - pan.current.y })
      }}
      onPointerUp={(e) => {
        pointers.current.delete(e.pointerId)
        if (pointers.current.size < 2) pinch.current = null
        if (!pointers.current.size) pan.current = null
        if (scale <= 1.02) setPos({ x: 0, y: 0 })
      }}
      onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
    >
      {file.ready ? (
        <img
          src={fileSrc(file.id, 'preview')}
          alt={alt}
          draggable={false}
          loading="lazy"
          className="max-h-full max-w-full object-contain select-none"
          style={{
            transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})`,
            transition: pointers.current.size ? 'none' : 'transform 120ms',
          }}
        />
      ) : (
        <div className="size-24 animate-pulse rounded-card bg-white/10" />
      )}
    </div>
  )
}

/** Swipeable pages, pinch/double-tap zoom, full screen, page indicator, download; arrow keys on desktop. */
export function FileViewer({
  files,
  title,
  className,
  tall = false,
}: {
  files: ViewerFile[]
  title: string
  className?: string | undefined
  /** Desktop side pane: fill the window height instead of ~half of it. */
  tall?: boolean | undefined
}) {
  const { t, locale } = useI18n()
  const [index, setIndex] = useState(0)
  const [full, setFull] = useState(false)
  const track = useRef<HTMLDivElement>(null)
  const num = (n: number) => (locale === 'bn' ? toBanglaDigits(n) : String(n))
  const go = useCallback(
    (i: number) => {
      const el = track.current
      const clamped = Math.max(0, Math.min(files.length - 1, i))
      if (el) el.scrollTo({ left: clamped * el.clientWidth, behavior: 'smooth' })
      setIndex(clamped)
    },
    [files.length],
  )
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(index + 1)
      else if (e.key === 'ArrowLeft') go(index - 1)
      else if (e.key === 'Escape') setFull(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, go])
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-run when full screen toggles to keep the same page
  useEffect(() => {
    // keep the same page when toggling full screen
    const el = track.current
    if (el) el.scrollLeft = index * el.clientWidth
  }, [full, index])
  if (!files.length) return null
  const current = files[index]
  const view = (
    <section
      aria-label={t('viewer.label', { title })}
      className={cn(
        full ? 'fixed inset-0 z-50 flex flex-col bg-black' : 'relative overflow-hidden rounded-card bg-[#0b1214]',
        className,
      )}
    >
      <div
        ref={track}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable region must be reachable by keyboard (axe scrollable-region-focusable)
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget
          const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth))
          if (i !== index) setIndex(i)
        }}
        className={cn(
          'flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]',
          full ? 'min-h-0 flex-1' : tall ? 'h-[calc(100dvh-8rem)] min-h-64' : 'h-[46vh] max-h-[520px] min-h-64',
        )}
      >
        {files.map((f, i) => (
          <div key={f.id} className="size-full shrink-0 snap-center">
            <ZoomImage
              file={f}
              active={i === index}
              alt={t('viewer.page', { n: num(i + 1), total: num(files.length) })}
            />
          </div>
        ))}
      </div>
      <div
        className={cn(
          'flex items-center gap-1 px-1 py-1 text-white',
          full
            ? 'pb-[max(8px,env(safe-area-inset-bottom))]'
            : 'absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent',
        )}
      >
        {files.length > 1 ? (
          <>
            <IconButton
              tone="onDark"
              label={t('viewer.prev')}
              icon={<ChevronLeft size={22} aria-hidden />}
              onClick={() => go(index - 1)}
              disabled={index === 0}
            />
            <span className="min-w-14 text-center text-sm font-semibold tabular" aria-live="polite">
              {num(index + 1)} / {num(files.length)}
            </span>
            <IconButton
              tone="onDark"
              label={t('viewer.next')}
              icon={<ChevronRight size={22} aria-hidden />}
              onClick={() => go(index + 1)}
              disabled={index === files.length - 1}
            />
          </>
        ) : null}
        <span className="flex-1" />
        {current ? (
          <a
            href={`${fileSrc(current.id, 'original')}&download=1`}
            aria-label={t('viewer.download')}
            className="press inline-flex size-12 items-center justify-center rounded-full text-white hover:bg-white/15"
          >
            <Download size={22} aria-hidden />
          </a>
        ) : null}
        <IconButton
          tone="onDark"
          label={full ? t('viewer.exitFull') : t('viewer.full')}
          icon={full ? <X size={22} aria-hidden /> : <Maximize2 size={22} aria-hidden />}
          onClick={() => setFull((f) => !f)}
        />
      </div>
    </section>
  )
  // full screen escapes any transformed ancestor (pull-to-refresh) so it covers the bottom nav
  return full ? createPortal(view, document.body) : view
}
