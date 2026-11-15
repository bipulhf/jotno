import { formatDate, formatNumber } from '@jotno/shared/format'
import { ArrowUp, Check } from 'lucide-react'
import { useI18n } from '~/i18n/context'
import type { Act } from '../../kit/act'
import { Roll } from '../../kit/motion/Roll'
import { Swap } from '../../kit/motion/Swap'
import { Stage } from '../../kit/stage'
import { Bar } from '../../kit/window'
import './demo-look.css'
import './trend-demo.css'

// A lab trend: Ammu's fasting glucose over two and a half years, as the app's trend screen draws it.
// Beats: the card rests on the latest result (high); the pointer comes onto the chart and runs along
// the line in one stroke, the headline reading out each test it passes; it holds on the one result
// that came back in range (the flag turns to normal); it carries on to the latest and leaves, and
// the headline returns to the latest. Loops.
//
// The headline is the readout (no tooltip): only the digits that change roll, the flag crossfades,
// and the hairline follows the pointer while the dot rides the line under it.

const VALUES = [7.8, 7.6, 7.2, 7.1, 6.8, 6.4, 6.0, 6.9]
const DATES = [
  '2024-02-10',
  '2024-06-12',
  '2024-10-08',
  '2025-02-15',
  '2025-06-20',
  '2025-10-11',
  '2026-05-04',
  '2026-10-28',
]
const LATEST = VALUES.length - 1
const IN_RANGE = 6
const RANGE = { low: 3.9, high: 6.1 }
const DOMAIN = { min: 3.4, max: 8.4 }

const PLOT = { wide: { w: 432, h: 150 }, compact: { w: 294, h: 128 } }
/** Room each side so the end markers sit whole inside the plot. */
const PAD_X = 8

const TIMES = DATES.map((d) => Date.parse(d))
const T0 = TIMES[0]!
const T1 = TIMES[LATEST]!

type Pt = { x: number; y: number }

/** Where each reading is drawn in a plot `w` × `h`: by date across, by value up. */
function points(w: number, h: number): Pt[] {
  return VALUES.map((v, i) => ({
    x: PAD_X + ((TIMES[i]! - T0) / (T1 - T0)) * (w - PAD_X * 2),
    y: h - ((v - DOMAIN.min) / (DOMAIN.max - DOMAIN.min)) * h,
  }))
}

const yOf = (v: number, h: number) => h - ((v - DOMAIN.min) / (DOMAIN.max - DOMAIN.min)) * h

/** The line's height at `x`, between the readings either side of it. */
function yOn(pts: Pt[], x: number): number {
  const first = pts[0]!
  const last = pts[pts.length - 1]!
  if (x <= first.x) return first.y
  if (x >= last.x) return last.y
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!
    const b = pts[i]!
    if (x <= b.x) return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x)
  }
  return last.y
}

function nearest(pts: Pt[], x: number): number {
  let near = 0
  for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i]!.x - x) < Math.abs(pts[near]!.x - x)) near = i
  return near
}

/** Where the pointer rests between runs: below and right of the chart, clear of the words. */
const REST = { wide: { x: 520, y: 440 }, compact: { x: 320, y: 390 } }

type S = { day: number | null; x: number | null }
const START: S = { day: null, x: null }
const POSTER: S = { day: IN_RANGE, x: null }

async function script(a: Act<S>) {
  await a.wait(700)
  const box = a.rect('plot')
  const size = PLOT[a.layout]
  const pts = points(size.w, size.h)
  // A little below the line, so the pointer never hides the dot it moves
  const at = (i: number) => ({ x: box.x + pts[i]!.x, y: box.y + pts[i]!.y + 22 })
  const scrub = (pt: Pt) => {
    const x = Math.max(0, Math.min(size.w, pt.x - box.x))
    a.put({ day: nearest(pts, x), x })
  }

  // Onto the line at the second test, then one steady run to the result that came back in range
  a.mark('hover')
  await a.move(at(1), { duration: 800 })
  a.put({ day: 1, x: pts[1]!.x })
  await a.wait(600)
  a.mark('scrub')
  await a.move(at(IN_RANGE), {
    duration: 1700,
    path: (e, from, to) => ({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e }),
    onMove: scrub,
  })
  a.mark('normal')
  await a.wait(1800)
  // On to the latest, which is up again
  await a.move(at(LATEST), {
    duration: 700,
    path: (e, from, to) => ({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e }),
    onMove: scrub,
  })
  await a.wait(1200)

  // Off the chart: the readout lets go as the pointer crosses the plot's edge
  a.mark('leave')
  let gone = false
  await a.move(REST[a.layout], {
    duration: 650,
    onMove: (pt) => {
      if (!gone && (pt.x > box.x + box.width || pt.y > box.y + box.height)) {
        gone = true
        a.put({ day: null })
      }
    },
  })
  await a.wait(900)
  await a.snap({ x: null })
}

export default function TrendDemo() {
  const { t, locale } = useI18n()
  const num = (v: number) => formatNumber(v, locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return (
    <Stage<S>
      width={600}
      height={480}
      compact={{ below: 560, width: 358, height: 420 }}
      initial={START}
      poster={POSTER}
      script={script}
      cursor={{ at: REST }}
      className="jt-demo td"
    >
      {(s, _rect, layout) => {
        const size = PLOT[layout]
        const pts = points(size.w, size.h)
        const shown = s.day ?? LATEST
        const value = VALUES[shown]!
        const high = value > RANGE.high
        const on = s.day !== null
        const hx = s.x ?? (s.day === null ? null : pts[s.day]!.x)
        const dot = hx === null ? null : { x: hx, y: yOn(pts, hx) }
        const bandTop = yOf(RANGE.high, size.h)
        const bandBottom = yOf(RANGE.low, size.h)
        return (
          <div className="td-card">
            <div className="td-who">
              <Roll variant="fade">{on ? t('site.demo.member.ammu') : t('site.demo.trend.latest')}</Roll>
            </div>
            <div className="td-title">{t('site.demo.trend.title')}</div>
            <div className="td-head">
              <span className="td-value">
                <Roll stagger={30}>{num(value)}</Roll>
              </span>
              <span className="td-unit">mmol/L</span>
              <span className="td-flag" data-high={high || undefined}>
                <Swap id={high ? 'high' : 'normal'} duration={300}>
                  <span className="td-flag__in">
                    {high ? <ArrowUp size={14} strokeWidth={2.6} /> : <Check size={14} strokeWidth={2.6} />}
                    {high ? t('site.demo.trend.high') : t('site.demo.trend.normal')}
                  </span>
                </Swap>
              </span>
            </div>
            <div className="td-date">
              <Roll>{formatDate(DATES[shown]!, locale)}</Roll>
            </div>

            <div
              className="td-plot"
              data-target="plot"
              data-cursor="crosshair"
              style={{ width: size.w, height: size.h }}
            >
              <svg className="td-svg" width={size.w} height={size.h} aria-hidden>
                <rect className="td-band" x={0} y={bandTop} width={size.w} height={bandBottom - bandTop} rx={4} />
                <polyline className="td-line" points={pts.map((p) => `${p.x},${p.y}`).join(' ')} />
              </svg>
              {pts.map((p, i) => (
                <span
                  key={DATES[i]}
                  className="td-mark"
                  data-normal={VALUES[i]! <= RANGE.high || undefined}
                  data-on={s.day === i || undefined}
                  style={{ left: p.x, top: p.y }}
                />
              ))}
              <span className="td-hair" data-on={(dot && on) || undefined} style={dot ? { left: dot.x } : undefined} />
              <span
                className="td-dot"
                data-on={(dot && on) || undefined}
                style={dot ? { left: dot.x, top: dot.y } : undefined}
              />
            </div>
            <div className="td-axis" style={{ width: size.w }}>
              <span>{formatDate(DATES[0]!, locale, 'monthYear')}</span>
              <span>{formatDate(DATES[LATEST]!, locale, 'monthYear')}</span>
            </div>
            <div className="td-legend">
              <span className="td-legend__swatch" />
              {t('site.demo.trend.range')}
            </div>

            {/* The readings table under the chart, running off the crop */}
            <div className="td-rows">
              {[
                [96, 52],
                [84, 46],
                [104, 50],
              ].map(([d, v]) => (
                <div key={d} className="td-row">
                  <Bar w={d!} h={8} r={4} tone={3} />
                  <Bar w={v!} h={8} r={4} tone={3} />
                </div>
              ))}
            </div>
          </div>
        )
      }}
    </Stage>
  )
}
