import { describe, expect, test } from 'bun:test'
import { OpenAIReranker, readOrder } from './reranker'

const ok = (text: string) =>
  new Response(
    JSON.stringify({
      output: [{ content: [{ type: 'output_text', text }] }],
      usage: { input_tokens: 40, output_tokens: 5 },
    }),
    { status: 200 },
  )

describe('reranker', () => {
  test('readOrder keeps valid, unique numbers up to top, as 0-based indexes', () => {
    expect(readOrder([3, 1, 3, 9, 0, 2], 3, 5)).toEqual([2, 0, 1])
    expect(readOrder([2, 1, 3], 3, 2)).toEqual([1, 0])
  })

  test('sends numbered excerpts with store:false and reads the order', async () => {
    let sent: Record<string, unknown> = {}
    const fetchMock = (async (_url: string, init: RequestInit) => {
      sent = JSON.parse(String(init.body))
      return ok('{"ranked":[2,1]}')
    }) as unknown as typeof fetch
    const r = await new OpenAIReranker('k', 'small', fetchMock).rerank({
      query: 'ammur sugar',
      docs: ['Napa', 'HbA1c 7.8 %'],
      top: 2,
    })
    expect(r.order).toEqual([1, 0])
    expect(r.usage).toMatchObject({ inputTokens: 40, model: 'small', provider: 'openai' })
    expect(sent.store).toBe(false)
    expect(JSON.stringify(sent.input)).toContain('[2]\\nHbA1c 7.8 %')
  })

  test('an unreadable answer throws, so the caller keeps its own order', async () => {
    const fetchMock = (async () => ok('nope')) as unknown as typeof fetch
    await expect(new OpenAIReranker('k', 's', fetchMock).rerank({ query: 'q', docs: ['a'], top: 1 })).rejects.toThrow()
  })
})
