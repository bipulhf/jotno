import { ArrowLeft, Check } from 'lucide-react'
import { useT } from '~/i18n/context'
import type { Act } from '../../kit/act'
import { Button } from '../../kit/controls/Button'
import { States } from '../../kit/motion/States'
import { Swap } from '../../kit/motion/Swap'
import { Spinner } from '../../kit/parts/Spinner'
import { Phone } from '../../kit/phone'
import { Stage } from '../../kit/stage'
import { Bar } from '../../kit/window'
import { useSiteDark } from './use-site-dark'
import './demo-look.css'
import './scan-demo.css'

// The hero: a paper prescription is photographed and Jotno reads it. Beats: the review screen opens
// with the fields still empty; each line on the paper is marked as its field fills in (doctor, two
// medicines, the follow-up); the status turns to "read"; a tap confirms, and the status says whose file
// it went into.
// Plays once and holds the result (the poster is that final frame).
//
// The paper is the source document, an English prescription as Bangladeshi doctors write them, so
// its lines are the same in both languages and stay out of the catalogs.

const PAPER = {
  doctor: 'Prof. Dr. Farhana Ahmed',
  lines: ['1. Tab. Osartil 50mg — 1+0+1', '2. Tab. Ecosprin 75mg — 0+1+0'],
  followUp: '১ মাস পর দেখা করবেন',
  medicines: ['Tab. Osartil 50mg', 'Tab. Ecosprin 75mg'],
}

type S = { read: number; done: boolean; confirmed: boolean; saved: boolean }
const START: S = { read: 0, done: false, confirmed: false, saved: false }
const POSTER: S = { read: 4, done: true, confirmed: true, saved: true }

async function script(a: Act<S>) {
  await a.wait(900)
  for (let i = 1; i <= 4; i++) {
    a.put({ read: i })
    await a.wait(820)
  }
  a.put({ done: true })
  await a.wait(1100)
  a.mark('confirm')
  await a.click({ at: 'confirm', x: 0.84, y: 0.6 })
  a.put({ confirmed: true })
  await a.wait(450)
  a.put({ saved: true })
  await a.move('rest')
  await a.wait(2600)
}

/** One line of the source paper; it is marked once the field it fills is read. */
function PaperLine({ on, children, className }: { on: boolean; children: string; className?: string }) {
  return (
    <span className={`sd-mark ${className ?? ''}`} data-on={on || undefined}>
      {children}
    </span>
  )
}

function Field({
  label,
  value,
  sub,
  ready,
  w,
}: {
  label: string
  value: string
  sub?: string
  ready: boolean
  w: number
}) {
  return (
    <div className="sd-field">
      <span className="sd-field__label">{label}</span>
      <States
        align="start"
        value={ready ? 'done' : 'wait'}
        states={{
          wait: (
            <span className="sd-field__wait">
              <Bar w={w} h={12} r={6} tone={3} />
              {sub ? <Bar w={Math.round(w * 0.6)} h={9} r={5} tone={2} /> : null}
            </span>
          ),
          done: (
            <span className="sd-field__value">
              <b>{value}</b>
              {sub ? <span>{sub}</span> : null}
            </span>
          ),
        }}
      />
    </div>
  )
}

export default function ScanDemo() {
  const t = useT()
  const dark = useSiteDark()
  return (
    <Stage<S>
      width={560}
      height={600}
      compact={{ below: 520, width: 358, height: 560 }}
      initial={START}
      poster={POSTER}
      script={script}
      play="once"
      cursor={{ at: { wide: { x: 470, y: 560 }, compact: { x: 300, y: 540 } }, style: 'touch' }}
      className="jt-demo sd"
    >
      {(s, _rect, layout) => {
        const status = s.saved ? 'saved' : s.done ? 'read' : 'reading'
        return (
          <>
            {layout === 'wide' ? (
              <div className="sd-paper">
                <div className="sd-paper__head">
                  <PaperLine on={s.read >= 1} className="sd-paper__doctor">
                    {PAPER.doctor}
                  </PaperLine>
                  <Bar w={112} h={5} r={3} tone={3} />
                </div>
                <div className="sd-paper__rule" />
                <span className="sd-paper__rx">Rx</span>
                <div className="sd-paper__body">
                  {PAPER.lines.map((line, i) => (
                    <PaperLine key={line} on={s.read >= i + 2}>
                      {line}
                    </PaperLine>
                  ))}
                  <Bar w={128} h={5} r={3} tone={3} />
                  <Bar w={96} h={5} r={3} tone={3} />
                </div>
                <PaperLine on={s.read >= 4} className="sd-paper__foot">
                  {PAPER.followUp}
                </PaperLine>
              </div>
            ) : null}

            <Phone
              width={layout === 'wide' ? 316 : 310}
              className="sd-phone"
              time="9:41"
              dark={dark}
              wallpaper="var(--jt-bg)"
            >
              <div className="sd-app">
                <div className="sd-head">
                  <ArrowLeft size={24} strokeWidth={2} />
                  <span>{t('review.screenTitle')}</span>
                </div>

                <div className="sd-body">
                  {/* a photo of the paper, cropped by its frame on purpose */}
                  <div className="sd-photo" data-crop>
                    <div className="sd-thumb">
                      <span className="sd-thumb__line" data-on={s.read >= 1 || undefined} style={{ width: '58%' }} />
                      <span className="sd-thumb__rule" />
                      <span className="sd-thumb__line" data-on={s.read >= 2 || undefined} style={{ width: '76%' }} />
                      <span className="sd-thumb__line" data-on={s.read >= 3 || undefined} style={{ width: '70%' }} />
                      <span className="sd-thumb__line sd-thumb__line--faint" style={{ width: '44%' }} />
                      <span className="sd-thumb__line" data-on={s.read >= 4 || undefined} style={{ width: '50%' }} />
                    </div>
                    <span className="sd-status" data-done={s.done || undefined}>
                      <Swap id={status}>
                        <span className="sd-status__in">
                          {status === 'reading' ? <Spinner size={14} /> : <Check size={16} strokeWidth={2.6} />}
                          {status === 'reading'
                            ? t('review.reading')
                            : status === 'read'
                              ? t('site.demo.scan.read')
                              : t('site.demo.scan.saved')}
                        </span>
                      </Swap>
                    </span>
                  </div>

                  <div className="sd-who">
                    <span className="sd-avatar">{t('site.demo.initial.abbu')}</span>
                    <b>{t('site.demo.member.abbu')}</b>
                    <span className="sd-chip">{t('site.demo.scan.type')}</span>
                  </div>

                  <div className="sd-card">
                    <Field label={t('site.demo.scan.doctorLabel')} value={PAPER.doctor} ready={s.read >= 1} w={190} />
                    <Field
                      label={t('site.demo.scan.medLabel')}
                      value={PAPER.medicines[0]!}
                      sub={t('site.demo.scan.med1Dose')}
                      ready={s.read >= 2}
                      w={168}
                    />
                    <Field
                      label={t('site.demo.scan.medLabel')}
                      value={PAPER.medicines[1]!}
                      sub={t('site.demo.scan.med2Dose')}
                      ready={s.read >= 3}
                      w={176}
                    />
                    <Field
                      label={t('site.demo.scan.followLabel')}
                      value={t('site.demo.scan.follow')}
                      ready={s.read >= 4}
                      w={92}
                    />
                  </div>

                  <div className="sd-actions">
                    <Button
                      variant="primary"
                      size="large"
                      className="sd-confirm"
                      data-target="confirm"
                      data-ready={s.done || undefined}
                      icon={s.confirmed ? <Check size={20} strokeWidth={2.6} /> : undefined}
                    >
                      {s.confirmed ? t('review.confirmed') : t('review.confirm')}
                    </Button>
                  </div>
                </div>
              </div>
            </Phone>
            <span data-target="rest" className="sd-rest" />
          </>
        )
      }}
    </Stage>
  )
}
