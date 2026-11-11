import { describe, expect, test } from 'vitest'
import { initials, memberColorStyle } from './member-color'

describe('member colours', () => {
  test('wraps after 8', () => {
    expect(memberColorStyle(0)).toMatchObject({ '--m-tab': 'var(--jt-m1-tab)' })
    expect(memberColorStyle(8)).toMatchObject({ '--m-tab': 'var(--jt-m1-tab)' })
  })
  test('initials', () => {
    expect(initials('Bipul Hasan')).toBe('BH')
    expect(initials('nusrat')).toBe('N')
    expect(initials('আম্মু')).toBe('আ')
    expect(initials('  ')).toBe('?')
  })
})
