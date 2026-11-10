import { describe, expect, test } from 'bun:test'
import { DashFilter, noDash } from './no-dash'

const stream = (pieces: string[]) => {
  const f = new DashFilter()
  return pieces.map((p) => f.push(p)).join('') + f.end()
}

describe('no em dashes', () => {
  test('a dash between words becomes a comma', () => {
    expect(noDash('Napa — 500 mg')).toBe('Napa, 500 mg')
    expect(noDash('চলমান ওষুধ — নাপা')).toBe('চলমান ওষুধ, নাপা')
    expect(noDash('a—b')).toBe('a, b')
  })

  test('a dash starting a line becomes a list hyphen', () => {
    expect(noDash('Medicines:\n— Napa')).toBe('Medicines:\n- Napa')
  })

  test('works when the dash and its spaces arrive in different pieces', () => {
    expect(stream(['Napa ', '— ', '500 mg'])).toBe('Napa, 500 mg')
    expect(stream(['Napa —', ' 500', ' mg'])).toBe('Napa, 500 mg')
    expect(stream(['Napa', ' ', ' ', '—', ' ', 'x'])).toBe('Napa, x')
    expect(stream(['one ', 'two ', 'three'])).toBe('one two three')
  })

  test('other dashes stay', () => {
    expect(noDash('5–10 mg, 1-0-1')).toBe('5–10 mg, 1-0-1')
  })
})
