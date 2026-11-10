import { describe, expect, test } from 'bun:test'
import { aiConfigured, EnvError, loadEnv, testRoutesEnabled } from './env'

describe('env', () => {
  test('defaults', () => {
    const env = loadEnv({})
    expect(env.NODE_ENV).toBe('development')
    expect(env.AI_PROVIDER).toBe('fake')
    expect(env.TEST_ROUTES).toBe(false)
  })
  test('invalid values are listed', () => {
    expect(() => loadEnv({ NODE_ENV: 'staging', APP_URL: 'nope' })).toThrow(EnvError)
    try {
      loadEnv({ NODE_ENV: 'staging', APP_URL: 'nope' })
    } catch (e) {
      expect(String((e as Error).message)).toContain('NODE_ENV')
      expect(String((e as Error).message)).toContain('APP_URL')
    }
  })
  test('test routes refused in production', () => {
    expect(() => loadEnv({ NODE_ENV: 'production', TEST_ROUTES: '1' })).toThrow('TEST_ROUTES')
  })
  test('testRoutesEnabled needs both flags', () => {
    expect(testRoutesEnabled({ NODE_ENV: 'test', TEST_ROUTES: true })).toBe(true)
    expect(testRoutesEnabled({ NODE_ENV: 'development', TEST_ROUTES: true })).toBe(false)
    expect(testRoutesEnabled({ NODE_ENV: 'test', TEST_ROUTES: false })).toBe(false)
  })
  test('aiConfigured', () => {
    expect(aiConfigured({ AI_PROVIDER: 'fake', OPENAI_API_KEY: '', ANTHROPIC_API_KEY: '' })).toBe(true)
    // chat moved to OpenAI: the Anthropic key is optional now
    expect(aiConfigured({ AI_PROVIDER: 'live', OPENAI_API_KEY: '', ANTHROPIC_API_KEY: 'y' })).toBe(false)
    expect(aiConfigured({ AI_PROVIDER: 'live', OPENAI_API_KEY: 'x', ANTHROPIC_API_KEY: '' })).toBe(true)
    expect(aiConfigured({ AI_PROVIDER: 'live', OPENAI_API_KEY: 'x', ANTHROPIC_API_KEY: 'y' })).toBe(true)
  })
})
