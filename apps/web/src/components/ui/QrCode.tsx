import { useEffect, useState } from 'react'
import { cn } from '~/lib/cn'
import { type QrMatrix, qrMatrix, qrPath } from '~/lib/qr'

/**
 * Scannable QR: always black on white with a quiet zone, in both themes (scanners need the contrast).
 * `size` is the rendered width in px.
 */
export function QrCode({
  value,
  size,
  label,
  className,
}: {
  value: string
  size: number
  label: string
  className?: string
}) {
  const [m, setM] = useState<QrMatrix | null>(null)
  useEffect(() => {
    let live = true
    void qrMatrix(value).then((x) => live && setM(x))
    return () => {
      live = false
    }
  }, [value])
  return (
    <div
      role="img"
      aria-label={label}
      data-testid="qr"
      data-value={value}
      className={cn('rounded-card bg-white shadow-sm', className)}
      style={{ width: size, height: size }}
    >
      {m ? (
        <svg
          viewBox={`0 0 ${m.size + 8} ${m.size + 8}`}
          width={size}
          height={size}
          shapeRendering="crispEdges"
          aria-hidden
        >
          <rect width="100%" height="100%" fill="white" />
          <path d={qrPath(m)} fill="black" />
        </svg>
      ) : null}
    </div>
  )
}
