import { describe, expect, test } from 'vitest'
import { flatten, formatMessage } from './format-message'

describe('formatMessage', () => {
  test('interpolates', () => {
    expect(formatMessage('Hello {name}', { name: 'Bipul' })).toBe('Hello Bipul')
  })
  test('missing values render empty', () => {
    expect(formatMessage('Hi {name}!', {})).toBe('Hi !')
  })
  test('numbers are localized', () => {
    expect(formatMessage('{n} items', { n: 1490 }, 'bn')).toBe('১,৪৯০ items')
    expect(formatMessage('{n, number}', { n: 3 }, 'bn')).toBe('৩')
  })
  test('plural en', () => {
    const m = '{count, plural, =0 {No documents} one {# document} other {# documents}} ready'
    expect(formatMessage(m, { count: 0 })).toBe('No documents ready')
    expect(formatMessage(m, { count: 1 })).toBe('1 document ready')
    expect(formatMessage(m, { count: 3 })).toBe('3 documents ready')
  })
  test('plural bn uses Bangla digits', () => {
    const m = '{count, plural, other {#টি ডকুমেন্ট}} দেখার জন্য তৈরি'
    expect(formatMessage(m, { count: 3 }, 'bn')).toBe('৩টি ডকুমেন্ট দেখার জন্য তৈরি')
  })
  test('select', () => {
    const m = '{sex, select, male {He} female {She} other {They}} came'
    expect(formatMessage(m, { sex: 'female' })).toBe('She came')
    expect(formatMessage(m, { sex: 'x' })).toBe('They came')
  })
  test('nested plural inside select', () => {
    const m = '{who, select, me {You have {n, plural, one {# record} other {# records}}} other {{name} has #}}'
    expect(formatMessage(m, { who: 'me', n: 2 })).toBe('You have 2 records')
  })
  test('flatten', () => {
    expect(flatten({ a: { b: 'x', c: { d: 'y' } }, e: 'z' })).toEqual({ 'a.b': 'x', 'a.c.d': 'y', e: 'z' })
  })
})
