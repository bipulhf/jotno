import { describe, expect, test } from 'vitest'
import { initials, isDashedTab, memberColorStyle } from './member-color'

describe('member colours', () => {
  test('wraps after 8 and dashes members 9+', () => {
    expect(memberColorStyle(0)).toMatchObject({ '--m-tab': 'var(--jt-m1-tab)' })
    expect(memberColorStyle(8)).toMatchObject({ '--m-tab': 'var(--jt-m1-tab)' })
    expect(isDashedTab(7)).toBe(false)
    expect(isDashedTab(8)).toBe(true)
  })
  test('initials', () => {
    expect(initials('Bipul Hasan')).toBe('BH')
    expect(initials('nusrat')).toBe('N')
    expect(initials('আম্মু')).toBe('আ')
    expect(initials('  ')).toBe('?')
  })
})
