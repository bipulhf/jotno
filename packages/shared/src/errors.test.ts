import { expect, test } from 'bun:test'
import { ERROR_CODES, isApiErrorBody } from './errors'

test('isApiErrorBody', () => {
  expect(isApiErrorBody({ error: { code: 'NOT_FOUND', message: 'x' } })).toBe(true)
  expect(isApiErrorBody({ error: null })).toBe(false)
  expect(isApiErrorBody({ error: { message: 'x' } })).toBe(false)
  expect(isApiErrorBody('nope')).toBe(false)
  expect(isApiErrorBody(null)).toBe(false)
  expect(ERROR_CODES).toContain('PASSWORD_CHANGE_REQUIRED')
})
