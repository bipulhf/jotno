import { formatDate, formatNumber, type Locale } from '@jotno/shared/format'
import type { LabSeriesDto } from '@jotno/shared/types/chat'
import { useEffect, useId, useRef, useState } from 'react'
import { useT } from '~/i18n/context'

const PAD = { l: 48, r: 16, t: 14, b: 28 }

/**
 * Small lab trend chart (SVG, no chart library): line + points, the report's normal range as a band,
 * out-of-range points marked by shape and colour. A visually hidden table carries the same values.
 */
export function LabTrendChart({
  series,
  locale,
  height = 180,
  onPoint,
  selected,
}: {
  series: LabSeriesDto
  locale: Locale
  height?: number
  /** Tapping a point (02 §6.10): the page shows a card with "Open report". */
  onPoint?: ((p: LabSeriesDto['points'][number]) => void) | undefined
  /** `recordId|date` of the highlighted point. */
  selected?: string | null | undefined
}) {
  const H = height
  const t = useT()
  const id = useId()
  // drawn at its real pixel width so labels stay 12–13 px on every screen
  const box = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(320)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(Math.max(240, Math.min(640, el.clientWidth))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const pts = series.points.filter((p): p is typeof p & { value: number } => p.value !== null)
  if (pts.length === 0) return null
  const values = pts.map((p) => p.value)
  const lo = Math.min(...values, series.refLow ?? Number.POSITIVE_INFINITY)
  const hi = Math.max(...values, series.refHigh ?? Number.NEGATIVE_INFINITY)
  const span = hi - lo || Math.abs(hi) || 1
  const yMin = lo - span * 0.15
  const yMax = hi + span * 0.15
  const t0 = Date.parse(pts[0]?.date ?? '')
  const t1 = Date.parse(pts[pts.length - 1]?.date ?? '')
  const x = (d: string) =>
    PAD.l + (t1 === t0 ? (W - PAD.l - PAD.r) / 2 : ((Date.parse(d) - t0) / (t1 - t0)) * (W - PAD.l - PAD.r))
  const y = (v: number) => PAD.t + (1 - (v - yMin) / (yMax - yMin)) * (H - PAD.t - PAD.b)
  const unit = pts[pts.length - 1]?.unit ?? series.test.unit ?? ''
  const first = pts[0]
  const last = pts[pts.length - 1]
  const summary = t('chart.summary', {
    test: series.test.name,
    first: first ? `${formatNumber(first.value, locale)} ${unit} (${formatDate(first.date, locale, 'short')})` : '',
    last: last ? `${formatNumber(last.value, locale)} ${unit} (${formatDate(last.date, locale, 'short')})` : '',
  })
  return (
    <figure className="rounded-card border border-line bg-surface p-3" aria-labelledby={`${id}-cap`}>
      <figcaption id={`${id}-cap`} className="mb-1 text-sm font-semibold text-ink">
        {series.test.name}
        {unit ? <span className="font-normal text-ink-2"> ({unit})</span> : null}
      </figcaption>
      <div ref={box} className="w-full max-w-[640px]">
        <svg
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          className="block"
          role={onPoint ? 'group' : 'img'}
          aria-label={summary}
        >
          {series.refLow !== null && series.refHigh !== null ? (
            <rect
              x={PAD.l}
              width={W - PAD.l - PAD.r}
              y={y(series.refHigh)}
              height={Math.max(0, y(series.refLow) - y(series.refHigh))}
              className="fill-primary/15"
            />
          ) : null}
          <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} className="stroke-line" />
          <text x={PAD.l - 6} y={y(hi) + 4} textAnchor="end" className="fill-ink-2 text-[12px]">
            {formatNumber(hi, locale, { maximumFractionDigits: 1 })}
          </text>
          <text x={PAD.l - 6} y={y(lo) + 4} textAnchor="end" className="fill-ink-2 text-[12px]">
            {formatNumber(lo, locale, { maximumFractionDigits: 1 })}
          </text>
          <polyline
            fill="none"
            strokeWidth={2.5}
            strokeLinejoin="round"
            className="stroke-primary"
            points={pts.map((p) => `${x(p.date)},${y(p.value)}`).join(' ')}
          />
          {pts.map((p) => {
            const out = p.flag === 'high' || p.flag === 'low' || p.flag === 'abnormal'
            return out ? (
              <rect
                key={`${p.recordId}-${p.date}`}
                x={x(p.date) - 5}
                y={y(p.value) - 5}
                width={10}
                height={10}
                transform={`rotate(45 ${x(p.date)} ${y(p.value)})`}
                className="fill-high stroke-surface"
                strokeWidth={1.5}
              />
            ) : (
              <circle
                key={`${p.recordId}-${p.date}`}
                cx={x(p.date)}
                cy={y(p.value)}
                r={4.5}
                className="fill-primary stroke-surface"
                strokeWidth={1.5}
              />
            )
          })}
          {pts.map((p) =>
            selected === `${p.recordId}|${p.date}` ? (
              <circle
                key={`sel-${p.recordId}-${p.date}`}
                cx={x(p.date)}
                cy={y(p.value)}
                r={10}
                fill="none"
                strokeWidth={2.5}
                className="stroke-ink"
              />
            ) : null,
          )}
          {onPoint
            ? pts.map((p) => (
                // biome-ignore lint/a11y/useSemanticElements: an SVG hit area for a data point; <button> can't live inside <svg>
                <circle
                  key={`hit-${p.recordId}-${p.date}`}
                  role="button"
                  tabIndex={0}
                  aria-label={t('chart.point', {
                    value: `${formatNumber(p.value, locale)} ${p.unit ?? ''}`.trim(),
                    date: formatDate(p.date, locale),
                  })}
                  cx={x(p.date)}
                  cy={y(p.value)}
                  r={24}
                  fill="transparent"
                  className="cursor-pointer outline-none focus-visible:stroke-primary"
                  strokeWidth={2}
                  onClick={() => onPoint(p)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onPoint(p)
                    }
                  }}
                />
              ))
            : null}
          {last ? (
            <text
              x={Math.min(x(last.date), W - PAD.r)}
              y={Math.max(PAD.t + 10, y(last.value) - 10)}
              textAnchor="end"
              className="fill-ink text-[12px] font-semibold"
            >
              {formatNumber(last.value, locale)}
            </text>
          ) : null}
          {first ? (
            <text x={PAD.l} y={H - 8} className="fill-ink-2 text-[12px]">
              {formatDate(first.date, locale, 'monthYear')}
            </text>
          ) : null}
          {last && pts.length > 1 ? (
            <text x={W - PAD.r} y={H - 8} textAnchor="end" className="fill-ink-2 text-[12px]">
              {formatDate(last.date, locale, 'monthYear')}
            </text>
          ) : null}
        </svg>
      </div>
      {series.refLow !== null && series.refHigh !== null ? (
        <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-2">
          <span aria-hidden className="inline-block size-3 rounded-sm bg-primary/15 ring-1 ring-line" />
          {t('chart.normalBand')}: {formatNumber(series.refLow, locale)}–{formatNumber(series.refHigh, locale)}
        </p>
      ) : null}
      <table className="sr-only">
        <caption>{series.test.name}</caption>
        <tbody>
          {pts.map((p) => (
            <tr key={`${p.recordId}-${p.date}-row`}>
              <td>{formatDate(p.date, locale)}</td>
              <td>
                {formatNumber(p.value, locale)} {p.unit ?? ''}
              </td>
              <td>{t(`flag.${p.flag}`)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
