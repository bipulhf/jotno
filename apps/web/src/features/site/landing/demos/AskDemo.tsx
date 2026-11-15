import { ArrowUp, FlaskConical } from 'lucide-react'
import { useMemo } from 'react'
import { useT } from '~/i18n/context'
import type { Act } from '../../kit/act'
import { Button } from '../../kit/controls/Button'
import { Field } from '../../kit/controls/Field'
import { Collapse } from '../../kit/motion/Collapse'
import { Stream } from '../../kit/motion/Stream'
import { Spinner } from '../../kit/parts/Spinner'
import { Stage } from '../../kit/stage'
import { Bar, Window } from '../../kit/window'
import './demo-look.css'
import './ask-demo.css'

// Ask, in the browser: a question about Ammu's sugar is typed and sent; Jotno gathers her test results;
// the answer streams in, then the two reports it came from. Plays once; the poster is the answered thread.
//
// Typing goes grapheme by grapheme, so a Bangla vowel sign never shows on its own for a frame.

type Phase = 'idle' | 'thinking' | 'answer'
type S = { draft: string; sent: boolean; phase: Phase; words: number; sources: boolean }

const START: S = { draft: '', sent: false, phase: 'idle', words: 0, sources: false }
const ALL = 999
const POSTER: S = { draft: '', sent: true, phase: 'answer', words: ALL, sources: true }

function graphemes(text: string): string[] {
  const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  return Array.from(seg.segment(text), (g) => g.segment)
}

function scriptFor(question: string, answer: string) {
  const chars = graphemes(question)
  const words = answer.split(' ').length
  return async (a: Act<S>) => {
    await a.wait(700)
    a.mark('type')
    for (let i = 1; i <= chars.length; i++) {
      a.put({ draft: chars.slice(0, i).join('') })
      await a.wait(38 + ((i * 37) % 23))
    }
    await a.wait(350)
    a.mark('send')
    a.put({ sent: true, draft: '' })
    await a.wait(450)
    a.put({ phase: 'thinking' })
    await a.wait(1300)
    a.mark('stream')
    a.put({ phase: 'answer' })
    for (let i = 1; i <= words; i++) {
      a.put({ words: i })
      await a.wait(55)
    }
    await a.wait(300)
    a.mark('sources')
    a.put({ sources: true })
    await a.wait(2600)
  }
}

export default function AskDemo() {
  const t = useT()
  const question = t('site.demo.ask.q')
  const answer = t('site.demo.ask.a')
  const script = useMemo(() => scriptFor(question, answer), [question, answer])
  return (
    <Stage<S>
      width={600}
      height={480}
      compact={{ below: 560, width: 358, height: 420 }}
      initial={START}
      poster={POSTER}
      script={script}
      play="once"
      className="jt-demo ad"
    >
      {(s, _rect, layout) => {
        const page = (
          <div className="ad-body">
            <div className="ad-tabs">
              <span className="ad-tab" data-on>
                {t('ask.chat')}
              </span>
              <span className="ad-tab">{t('ask.results')}</span>
            </div>

            <div className="ad-thread">
              {[
                [150, '76%', '52%'],
                [132, '82%', '58%'],
                [168, '88%', '64%'],
              ].map(([q, l1, l2]) => (
                <div key={String(q)} className="ad-past">
                  <Bar w={q as number} h={30} r={15} tone={2} className="ad-past__q" />
                  <Bar w={l1 as string} h={8} r={4} tone={2} />
                  <Bar w={l2 as string} h={8} r={4} tone={2} />
                </div>
              ))}
              <Collapse open={s.sent} reveal="drop" from="below">
                <div className="ad-q">
                  <span>{question}</span>
                </div>
              </Collapse>
              <Collapse open={s.phase === 'thinking'}>
                <span className="ad-step">
                  <Spinner size={14} />
                  {t('ask.step.get_lab_series')}
                </span>
              </Collapse>
              <Collapse open={s.phase === 'answer'}>
                <div className="ad-a">
                  <Stream className="ad-stream" text={answer} count={s.words} />
                  <div className="ad-sources" data-on={s.sources || undefined}>
                    <span className="ad-source">
                      <FlaskConical size={14} strokeWidth={2} />
                      {t('site.demo.ask.source1')}
                    </span>
                    <span className="ad-source">
                      <FlaskConical size={14} strokeWidth={2} />
                      {t('site.demo.ask.source2')}
                    </span>
                  </div>
                </div>
              </Collapse>
            </div>

            <div className="ad-composer">
              <Field className="ad-field" value={s.draft} placeholder={t('ask.inputPlaceholder')} focused={!s.sent} />
              <Button
                variant="primary"
                className="ad-send"
                data-ready={s.draft ? true : undefined}
                icon={<ArrowUp size={18} strokeWidth={2.4} />}
              />
            </div>
          </div>
        )
        // Phone column: the page alone as a card, a gutter each side, off the bottom (a desktop
        // window that narrow would read as squashed)
        return layout === 'wide' ? (
          <Window url="jotno.bipulhf.dev/app/ask" urlShape="pill" className="ad-win">
            {page}
          </Window>
        ) : (
          <div className="ad-card">{page}</div>
        )
      }}
    </Stage>
  )
}
