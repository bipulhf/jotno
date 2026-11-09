import { describe, expect, test } from 'bun:test'
import { createLogger, redact, redactString } from './logger'

describe('logger redaction', () => {
  test('drops secrets and masks phones/emails', () => {
    const out = redact({
      phone: '+8801711000001',
      password: 'hunter22',
      token: 'abc',
      email: 'someone@example.com',
      nested: { content: 'Rx: Napa', ok: 1, prompt: 'x', answer: 'y' },
      list: [{ newPassword: 'x' }],
    })
    expect(out).toEqual({
      phone: '***001',
      password: '[redacted]',
      token: '[redacted]',
      email: '***@example.com',
      nested: { content: '[redacted]', ok: 1, prompt: '[redacted]', answer: '[redacted]' },
      list: [{ newPassword: '[redacted]' }],
    })
  })
  test('masks phones and long tokens inside strings', () => {
    expect(redactString('login 01711000001 ok')).toBe('login ***001 ok')
    expect(redactString('t=abcdefghijklmnopqrstuvwxyz0123456789ABCD')).toBe('t=[token]')
  })
  test('levels filter and output is JSON', () => {
    const lines: string[] = []
    const log = createLogger('warn', (l) => lines.push(l))
    log.info('hidden')
    log.warn('shown 01711000001', { phone: '01711000001' })
    expect(lines).toHaveLength(1)
    const parsed = JSON.parse(lines[0] ?? '{}')
    expect(parsed.msg).toBe('shown ***001')
    expect(parsed.phone).toBe('***001')
  })
})
