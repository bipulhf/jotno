import { describe, expect, test } from 'bun:test'
import { CHAT_PROMPT_VERSION } from './chat'
import { EXTRACTION_PROMPT_VERSION } from './extraction'
import { SUMMARY_PROMPT_VERSION } from './summary'
import { promptVersion } from './version'

describe('promptVersion', () => {
  test('is a stable 8-character hash that changes with the text', () => {
    expect(promptVersion('a')).toMatch(/^[0-9a-f]{8}$/)
    expect(promptVersion('a')).toBe(promptVersion('a'))
    expect(promptVersion('a')).not.toBe(promptVersion('b'))
  })
  test('each prompt has its own version', () => {
    expect(new Set([CHAT_PROMPT_VERSION, EXTRACTION_PROMPT_VERSION, SUMMARY_PROMPT_VERSION]).size).toBe(3)
  })
})
