import { useT } from '~/i18n/context'
import type { Act } from '../../kit/act'
import { LockScreen, Notification, Phone, WALLPAPER } from '../../kit/phone'
import { Stage } from '../../kit/stage'
import './demo-look.css'
import './remind-demo.css'

// Reminders for the whole family, as they arrive on a locked phone. A conveyor: three Jotno
// notifications on the lock screen; every few seconds the next one drops in at the top, the others
// move down as one and the oldest leaves into the crop. Four reminders cycle, so after four arrivals
// the stack is exactly the opening one and the loop has no seam.
//
// The arriving one is placed above the stack while hidden (a snap, no transitions), never carried up
// through it from the bottom.

const KEYS = ['abbu', 'ammu', 'ayaan', 'nusrat'] as const
/** Medicine names as printed on the pack: the same in both languages, so they stay out of the catalogs. */
const MEDICINE: Partial<Record<(typeof KEYS)[number], string>> = { abbu: 'Osartil 50mg', nusrat: 'Napa Extra' }
type Key = (typeof KEYS)[number]

/** order[0] is the newest; positions 0 to 2 show, 3 has left. `staged` waits above the top, hidden. */
type S = { order: Key[]; staged: Key | null }
const START: S = { order: ['abbu', 'ammu', 'ayaan', 'nusrat'], staged: null }

/** Notification height (64pt) plus the 8pt the lock screen keeps between them. */
const PITCH = 72

async function script(a: Act<S>) {
  // Every run starts from START, so the script keeps its own copy of the order
  let order = [...START.order]
  await a.wait(1600)
  for (let i = 0; i < KEYS.length; i++) {
    const next = order[3]!
    order = [next, ...order.slice(0, 3)]
    await a.snap({ staged: next })
    a.mark(`arrive-${i}`)
    a.put({ order, staged: null })
    await a.wait(i === KEYS.length - 1 ? 1200 : 2800)
  }
}

export default function RemindDemo() {
  const t = useT()
  return (
    <Stage<S>
      width={600}
      height={480}
      compact={{ below: 560, width: 358, height: 420 }}
      initial={START}
      script={script}
      className="jt-demo rd"
    >
      {(s, _rect, layout) => (
        <Phone width={layout === 'wide' ? 384 : 310} className="rd-phone" time="" dark wallpaper={WALLPAPER}>
          <LockScreen size="satellite" stack="top" date={t('site.demo.remind.date')} time={t('site.demo.remind.clock')}>
            <div className="rd-track">
              {KEYS.map((k) => {
                const at = s.staged === k ? -1 : s.order.indexOf(k)
                return (
                  <div
                    key={k}
                    className="rd-item"
                    data-at={at}
                    style={{ transform: at < 0 ? 'translateY(-18px) scale(0.94)' : `translateY(${at * PITCH}px)` }}
                  >
                    <Notification
                      icon={<img src="/icons/icon-192.png" alt="" />}
                      title={t(`site.demo.remind.${k}.title`, { medicine: MEDICINE[k] ?? '' })}
                      body={t(`site.demo.remind.${k}.body`)}
                      time={t('site.demo.remind.now')}
                    />
                  </div>
                )
              })}
            </div>
          </LockScreen>
        </Phone>
      )}
    </Stage>
  )
}
