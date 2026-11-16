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

describe('OpenAIChatModel: a round that fails is sent again only when that is safe', () => {
  const model = (fetchMock: unknown) => new OpenAIChatModel('k', 'm', 'low', fetchMock as typeof fetch, [1, 1])
  const failing = (text: string) =>
    new Response(
      [
        { type: 'response.output_text.delta', delta: text },
        { type: 'response.failed', response: { error: { message: 'x' } } },
      ]
        .map((e) => `data: ${JSON.stringify(e)}\n\n`)
        .join(''),
      { status: 200 },
    )

  test('busy server, rate limit or a dropped connection: tried again, then answered', async () => {
    for (const first of [
      () => Promise.resolve(new Response('busy', { status: 503 })),
      () => Promise.resolve(new Response('slow down', { status: 429 })),
      () => Promise.reject(new TypeError('fetch failed')),
    ]) {
      let calls = 0
      const r = await model(async () => (++calls === 1 ? first() : streamed('Hello'))).run(base)
      expect(r.text).toBe('Hello')
      expect(calls).toBe(2)
    }
  })

  test('still failing after two more tries: the error comes out', async () => {
    let calls = 0
    const run = model(async () => {
      calls++
      return new Response('busy', { status: 503 })
    }).run(base)
    await expect(run).rejects.toThrow('openai 503')
    expect(calls).toBe(3)
  })

  test('a refused request is not sent again', async () => {
    let calls = 0
    const run = model(async () => {
      calls++
      return new Response('bad', { status: 400 })
    }).run(base)
    await expect(run).rejects.toThrow('openai 400')
    expect(calls).toBe(1)
  })

  test('a round that already showed text is not sent again (the text would appear twice)', async () => {
    let calls = 0
    const shown: string[] = []
    const run = model(async () => {
      calls++
      return failing('Half an ans')
    }).run({ ...base, onText: (t) => shown.push(t) })
    await expect(run).rejects.toThrow('openai failed')
    expect(calls).toBe(1)
    expect(shown).toEqual(['Half an ans'])
  })

  test('stopped while waiting to try again: no further request', async () => {
    let calls = 0
    const ctrl = new AbortController()
    const slow = new OpenAIChatModel(
      'k',
      'm',
      'low',
      (async () => {
        calls++
        setTimeout(() => ctrl.abort(new Error('stopped')), 5)
        return new Response('busy', { status: 503 })
      }) as unknown as typeof fetch,
      [10_000],
    )
    await expect(slow.run({ ...base, signal: ctrl.signal })).rejects.toThrow('stopped')
    expect(calls).toBe(1)
  })
})
