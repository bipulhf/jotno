import { describe, expect, test } from 'bun:test'
import { parseDosePattern, parseDuration } from './dose'

describe('parseDosePattern', () => {
  const cases: [string, string | null, string[]][] = [
    ['1+0+1', '1+0+1', ['morning', 'night']],
    ['1+1+1', '1+1+1', ['morning', 'noon', 'night']],
    ['0+0+1', '0+0+1', ['night']],
    ['1+0+0', '1+0+0', ['morning']],
    ['0+1+0', '0+1+0', ['noon']],
    ['১+০+১', '1+0+1', ['morning', 'night']],
    ['০+০+১', '0+0+1', ['night']],
    ['১+১+১', '1+1+1', ['morning', 'noon', 'night']],
    ['1-0-1', '1+0+1', ['morning', 'night']],
    ['1 - 0 - 1', '1+0+1', ['morning', 'night']],
    ['1 + 0 + 1', '1+0+1', ['morning', 'night']],
    ['1–0–1', '1+0+1', ['morning', 'night']],
    ['1—1—1', '1+1+1', ['morning', 'noon', 'night']],
    ['½+0+½', '0.5+0+0.5', ['morning', 'night']],
    ['1/2+0+1/2', '0.5+0+0.5', ['morning', 'night']],
    ['0.5+0+0.5', '0.5+0+0.5', ['morning', 'night']],
    ['১/২+০+১/২', '0.5+0+0.5', ['morning', 'night']],
    ['1½+0+1½', '1.5+0+1.5', ['morning', 'night']],
    ['¼+0+¼', '0.25+0+0.25', ['morning', 'night']],
    ['2+0+2', '2+0+2', ['morning', 'night']],
    ['2+2+2', '2+2+2', ['morning', 'noon', 'night']],
    ['1+1+1+1', '1+1+1+1', ['morning', 'noon', 'evening', 'night']],
    ['1+0+1+0', '1+0+1+0', ['morning', 'evening']],
    ['0+0+0+1', '0+0+0+1', ['night']],
    ['১+১+১+১', '1+1+1+1', ['morning', 'noon', 'evening', 'night']],
    ['1x0x1', '1+0+1', ['morning', 'night']],
    ['1×1×1', '1+1+1', ['morning', 'noon', 'night']],
    ['(1+0+1)', '1+0+1', ['morning', 'night']],
    ['1+0+1 tab', '1+0+1', ['morning', 'night']],
    ['Tab. Seclo 20 ১+০+১ খাবারের আগে', '1+0+1', ['morning', 'night']],
    ['  1+0+1  ', '1+0+1', ['morning', 'night']],
    ['0+0+0', '0+0+0', []],
    ['10+0+10', '10+0+10', ['morning', 'night']],
  ]
  test.each(cases)('%s', (input, normalized, slots) => {
    const r = parseDosePattern(input)
    expect(r?.normalized ?? null).toBe(normalized)
    expect(r?.slots ?? []).toEqual(slots as never)
  })

  test.each(['', 'twice daily', '1+0', '1+0+1+1+1', 'abc+def+ghi', '11+0+1', '1/0+0+1', null, undefined])(
    'rejects %p',
    (input) => {
      expect(parseDosePattern(input as string)).toBeNull()
    },
  )
})

describe('parseDuration', () => {
  test.each([
    ['7 days', 7, false],
    ['৭ দিন', 7, false],
    ['14 days', 14, false],
    ['1 week', 7, false],
    ['২ সপ্তাহ', 14, false],
    ['1 month', 30, false],
    ['১ মাস', 30, false],
    ['3 months', 90, false],
    ['চলবে', null, true],
    ['continue', null, true],
    ['Cont.', null, true],
    ['5', 5, false],
    ['', null, false],
    ['as needed', null, false],
  ] as const)('%s', (input, days, continuing) => {
    expect(parseDuration(input)).toEqual({ days, continuing })
  })
})
