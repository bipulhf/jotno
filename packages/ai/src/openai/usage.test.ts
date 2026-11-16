import { describe, expect, test } from 'bun:test'
import { ChatRunFailed, type ChatRunInput } from '../types'
import { OpenAIChatModel } from './chat'
import { OpenAIEmbedder } from './embedder'
import { OpenAITitler } from './titler'

const sse = (events: unknown[]) =>
  new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(''), { status: 200 })

describe('every live call reports the tokens it used', () => {
  test('embeddings: vectors in the order asked, with the prompt tokens', async () => {
    const fetchMock = (async () =>
      new Response(
        JSON.stringify({
          data: [
            { index: 1, embedding: [0, 1] },
            { index: 0, embedding: [1, 0] },
          ],
          usage: { prompt_tokens: 42, total_tokens: 42 },
        }),
        { status: 200 },
      )) as unknown as typeof fetch
    const r = await new OpenAIEmbedder('k', 'embed-x', 2, fetchMock).embed(['a', 'b'])
    expect(r.vectors).toEqual([
      [1, 0],
      [0, 1],
    ])
    expect(r.usage).toEqual({ inputTokens: 42, outputTokens: 0, model: 'embed-x', provider: 'openai' })
  })

  test('thread titles', async () => {
    const fetchMock = (async () =>
      new Response(
        JSON.stringify({
          output: [{ content: [{ type: 'output_text', text: 'Ammu sugar results.' }] }],
          usage: { input_tokens: 80, output_tokens: 6 },
        }),
        { status: 200 },
      )) as unknown as typeof fetch
    const r = await new OpenAITitler('k', 'small-x', fetchMock).title({ question: 'q', answer: 'a', locale: 'en' })
    expect(r.title).toBe('Ammu sugar results')
    expect(r.usage).toMatchObject({ inputTokens: 80, outputTokens: 6, model: 'small-x', provider: 'openai' })
  })

  test('a chat that fails in its second round still reports the first round', async () => {
    let calls = 0
    const fetchMock = (async () => {
      calls++
      if (calls > 1) return new Response('bad request', { status: 400 })
      return sse([
        {
          type: 'response.completed',
          response: {
            status: 'completed',
            output: [{ type: 'function_call', call_id: 'c1', name: 'list_family_members', arguments: '{}' }],
            usage: { input_tokens: 900, output_tokens: 30, input_tokens_details: { cached_tokens: 600 } },
          },
        },
      ])
    }) as unknown as typeof fetch
    const input: ChatRunInput = {
      system: 'sys',
      history: [{ role: 'user', content: 'hi' }],
      tools: [],
      callTool: async () => ({ members: [] }),
      onText: () => {},
      locale: 'en',
    }
    const err = await new OpenAIChatModel('k', 'gpt-x', 'low', fetchMock, []).run(input).catch((e) => e)
    expect(err).toBeInstanceOf(ChatRunFailed)
    expect((err as ChatRunFailed).message).toContain('openai 400')
    expect((err as ChatRunFailed).usage).toMatchObject({ inputTokens: 900, outputTokens: 30, cachedTokens: 600 })
  })
})
