import { describe, expect, test } from 'bun:test'
import type { ChatRunInput } from '../types'
import { OpenAIChatModel } from './chat'

/** A streamed Responses API answer with one text delta. */
function streamed(text: string): Response {
  const events = [
    { type: 'response.output_text.delta', delta: text },
    {
      type: 'response.completed',
      response: { status: 'completed', output: [], usage: { input_tokens: 10, output_tokens: 2 } },
    },
  ]
  return new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(''), { status: 200 })
}

const base: ChatRunInput = {
  system: 'sys',
  history: [{ role: 'user', content: 'hi' }],
  tools: [],
  callTool: async () => null,
  onText: () => {},
  locale: 'en',
}

describe('OpenAIChatModel (mocked HTTP)', () => {
  test('sends the cache key and the default effort; streams the answer', async () => {
    let sent: Record<string, unknown> = {}
    const fetchMock = (async (_url: string, init: RequestInit) => {
      sent = JSON.parse(String(init.body))
      return streamed('Hello')
    }) as unknown as typeof fetch
    const r = await new OpenAIChatModel('k', 'gpt-x', 'low', fetchMock).run({ ...base, cacheKey: 'chat-abc' })
    expect(r.text).toBe('Hello')
    expect(sent.prompt_cache_key).toBe('chat-abc')
    expect(sent.store).toBe(false)
    expect(sent.reasoning).toEqual({ effort: 'low' })
  })

  test('leaves the cache key out when none is given', async () => {
    let sent: Record<string, unknown> = {}
    const fetchMock = (async (_url: string, init: RequestInit) => {
      sent = JSON.parse(String(init.body))
      return streamed('x')
    }) as unknown as typeof fetch
    await new OpenAIChatModel('k', 'gpt-x', 'low', fetchMock).run(base)
    expect('prompt_cache_key' in sent).toBe(false)
  })

  test('a question that needs more reasoning raises the effort, never lowers it', async () => {
    const efforts: unknown[] = []
    const fetchMock = (async (_url: string, init: RequestInit) => {
      efforts.push(JSON.parse(String(init.body)).reasoning)
      return streamed('x')
    }) as unknown as typeof fetch
    await new OpenAIChatModel('k', 'm', 'low', fetchMock).run({ ...base, minEffort: 'medium' })
    await new OpenAIChatModel('k', 'm', 'high', fetchMock).run({ ...base, minEffort: 'medium' })
    expect(efforts).toEqual([{ effort: 'medium' }, { effort: 'high' }])
  })
})
