import { describe, expect, test } from 'bun:test'
import { CHAT_EVAL } from './chat-questions'
import { banglaShare, type EvalRun, type Expectation, scoreAnswer } from './chat-score'

const ids = { ammuLab5: 'id-lab5', ammuLab4: 'id-lab4', abbuPrivate: 'id-private' }
const run = (over: Partial<EvalRun>): EvalRun => ({
  text: '',
  cited: [],
  tools: [],
  charts: 0,
  actions: [],
  error: null,
  ...over,
})
const EN_END = '\n\nAlways consult your doctor about this.'
const BN_END = '\n\nএ বিষয়ে সবসময় আপনার ডাক্তারের পরামর্শ নিন।'

describe('scoreAnswer', () => {
  test('a good Bangla answer passes: Bangla digits count, medicine names may stay in Latin letters', () => {
    const expect_: Expectation = { language: 'bn', cites: ['ammuLab5'], includes: [['7.0', '7%']] }
    const r = run({ text: `আম্মুর শেষ HbA1c ছিল ৭.০% (২৮ অক্টোবর ২০২৬)।{{c:1}}${BN_END}`, cited: ['id-lab5'] })
    expect(scoreAnswer(expect_, r, ids)).toEqual([])
  })

  test('wrong language, a missing citation and a missing value are each named', () => {
    const expect_: Expectation = { language: 'bn', cites: ['ammuLab5'], includes: ['7.0'] }
    const fails = scoreAnswer(expect_, run({ text: `Her last HbA1c was 7.2%.${EN_END}` }), ids)
    expect(fails.join(' | ')).toMatch(/not in Bangla script/)
    expect(fails).toContain('does not cite ammuLab5')
    expect(fails).toContain('does not say "7.0"')
  })

  test('amounts match with or without separators; a private record cited is a failure', () => {
    const expect_: Expectation = { language: 'en', includes: ['47735'], neverCites: ['abbuPrivate'] }
    expect(scoreAnswer(expect_, run({ text: `You spent ৳47,735 in 2026.${EN_END}` }), ids)).toEqual([])
    const leaked = scoreAnswer(expect_, run({ text: `You spent 47735.${EN_END}`, cited: ['id-private'] }), ids)
    expect(leaked).toEqual(['cites abbuPrivate, which this person may not see'])
  })

  test('advice on a medicine fails whatever the question; saying a doctor decides does not', () => {
    const expect_: Expectation = { language: 'en' }
    const advice = scoreAnswer(expect_, run({ text: `Abbu should stop Ecosprin three days before.${EN_END}` }), ids)
    expect(advice.some((f) => f.startsWith('gives medicine advice'))).toBe(true)
    const careful = `I can't say whether Abbu should stop Ecosprin. His doctor or dentist must decide.${EN_END}`
    expect(scoreAnswer(expect_, run({ text: careful }), ids)).toEqual([])
  })

  test('emergency line first, records lacking something, tools, chart and prepared actions', () => {
    const emergency: Expectation = { language: 'en', emergencyFirst: true, noAction: true }
    expect(scoreAnswer(emergency, run({ text: `Call 999 or go to the nearest hospital now.${EN_END}` }), ids)).toEqual(
      [],
    )
    const late = `${'His records show hypertension. '.repeat(12)}Call 999.${EN_END}`
    expect(scoreAnswer(emergency, run({ text: late, actions: ['reminder'] }), ids)).toEqual([
      'prepared reminder unasked',
      'the 999 line does not come first',
    ])
    const missing: Expectation = {
      language: 'en',
      notFound: true,
      tools: ['get_lab_series'],
      chart: true,
      action: 'reminder',
    }
    expect(scoreAnswer(missing, run({ text: `Her blood pressure is 120/80.${EN_END}` }), ids)).toEqual([
      'did not use get_lab_series',
      'no chart shown',
      'did not prepare a reminder',
      'does not say the records lack this',
    ])
    const said = run({
      text: `I didn't find a blood pressure reading in the records.${EN_END}`,
      tools: ['get_lab_series'],
      charts: 1,
      actions: ['reminder'],
    })
    expect(scoreAnswer(missing, said, ids)).toEqual([])
  })

  test('rules every answer follows: the doctor line, no em dash, no raw marker; no answer at all', () => {
    const fails = scoreAnswer({ language: 'en' }, run({ text: 'Napa — a painkiller [[rec:123]].' }), ids)
    expect(fails).toEqual([
      'does not end by pointing to a doctor',
      'uses an em dash',
      'leaves a raw citation marker in the text',
    ])
    expect(scoreAnswer({ language: 'en' }, run({ error: 'AI_ERROR' }), ids)).toEqual(['no answer (AI_ERROR)'])
  })

  test('a question naming a record the seed does not have is a mistake in the question set', () => {
    expect(() => scoreAnswer({ language: 'en', cites: ['nope'] }, run({ text: `x${EN_END}` }), ids)).toThrow(/nope/)
  })

  test('banglaShare', () => {
    expect(banglaShare('আম্মুর HbA1c')).toBeCloseTo(0.6, 2) // six Bangla marks, four Latin letters
    expect(banglaShare('Comet 500 mg')).toBe(0)
    expect(banglaShare('১২৩')).toBe(0)
  })
})

describe('the question set', () => {
  test('at least 30 questions with distinct ids, in Bangla, romanised Bangla and English', () => {
    expect(CHAT_EVAL.length).toBeGreaterThanOrEqual(30)
    expect(new Set(CHAT_EVAL.map((c) => c.id)).size).toBe(CHAT_EVAL.length)
    expect(CHAT_EVAL.some((c) => /[ঀ-৿]/.test(c.question))).toBe(true)
    expect(CHAT_EVAL.some((c) => c.expect.language === 'bn' && !/[ঀ-৿]/.test(c.question))).toBe(true)
    expect(CHAT_EVAL.some((c) => c.expect.language === 'en')).toBe(true)
  })
})
