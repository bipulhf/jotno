import { RefreshCw } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { useT } from '~/i18n/context'

/** Custom pull-to-refresh that doesn't fight browser overscroll (overscroll-behavior: contain on body). */
export function PullToRefresh({ onRefresh, children }: { onRefresh: () => Promise<unknown>; children: ReactNode }) {
  const t = useT()
  const start = useRef<number | null>(null)
  const [pull, setPull] = useState(0)
  const [busy, setBusy] = useState(false)
  const THRESHOLD = 70
  return (
    <div
      onTouchStart={(e) => {
        start.current = window.scrollY <= 0 ? (e.touches[0]?.clientY ?? null) : null
      }}
      onTouchMove={(e) => {
        if (start.current === null || busy) return
        const d = (e.touches[0]?.clientY ?? 0) - start.current
        setPull(d > 0 ? Math.min(110, d * 0.5) : 0)
      }}
      onTouchEnd={async () => {
        if (pull >= THRESHOLD * 0.6 && !busy) {
          setBusy(true)
          try {
            await onRefresh()
          } finally {
            setBusy(false)
          }
        }
        start.current = null
        setPull(0)
      }}
    >
      <div
        aria-live="polite"
        className="flex justify-center overflow-hidden text-primary transition-[height]"
        style={{ height: busy ? 44 : pull }}
      >
        {pull > 8 || busy ? (
          <span className="mt-2 inline-flex items-center gap-2 text-sm font-medium">
            <RefreshCw
              size={18}
              aria-hidden
              className={busy ? 'animate-spin' : ''}
              style={{ transform: busy ? undefined : `rotate(${pull * 3}deg)` }}
            />
            {busy ? t('state.refreshing') : null}
          </span>
        ) : null}
      </div>
      {children}
    </div>
  )
}
