import { describe, expect, test } from 'bun:test'
import { emptyExtraction } from '../extraction/schema'
import { ExtractionFailed } from '../types'
import { OpenAIExtractor } from './extractor'

const page = { mime: 'image/jpeg' as const, data: new Uint8Array([1, 2, 3]), originalName: 'rx.jpg' }
const ok = (text: string) =>
  new Response(
    JSON.stringify({
      output: [{ type: 'message', content: [{ type: 'output_text', text }] }],
      usage: { input_tokens: 100, output_tokens: 50 },
    }),
    { status: 200 },
  )

describe('OpenAIExtractor (mocked HTTP)', () => {
  test('sends strict schema, store:false, labelled pages; parses result and usage', async () => {
    let sent: Record<string, unknown> = {}
    const fetchMock = (async (_url: string, init: RequestInit) => {
      sent = JSON.parse(String(init.body))
      return ok(JSON.stringify(emptyExtraction('prescription')))
    }) as unknown as typeof fetch
    const r = await new OpenAIExtractor('k', 'gpt-x', fetchMock).extract({
      pages: [page, page],
      memberName: 'Ammu',
      locale: 'bn',
      typeHint: null,
    })
    expect(r.result.documentType).toBe('prescription')
    expect(r.usage).toMatchObject({ inputTokens: 100, outputTokens: 50, provider: 'openai' })
    expect(sent.store).toBe(false)
    expect(JSON.stringify(sent)).toContain('Page 2 of 2')
    expect((sent.text as { format: { strict: boolean } }).format.strict).toBe(true)
    expect(sent.prompt_cache_key).toMatch(/^extraction-[0-9a-f]{8}$/)
    expect(sent.reasoning).toEqual({ effort: 'medium' })
    expect(r.usage.promptVersion).toMatch(/^[0-9a-f]{8}$/)
  })
  test('retries once with validation errors, then fails', async () => {
    let calls = 0
    const fetchMock = (async () => {
      calls++
      return ok('{"nope":true}')
    }) as unknown as typeof fetch
    await expect(
      new OpenAIExtractor('k', 'm', fetchMock).extract({ pages: [page], memberName: 'A', locale: 'en' }),
    ).rejects.toBeInstanceOf(ExtractionFailed)
    expect(calls).toBe(2)
  })
  test('one automatic retry on 5xx', async () => {
    let calls = 0
    const fetchMock = (async () => {
      calls++
      return calls === 1
        ? new Response(JSON.stringify({ error: { message: 'busy' } }), { status: 503 })
        : ok(JSON.stringify(emptyExtraction()))
    }) as unknown as typeof fetch
    const r = await new OpenAIExtractor('k', 'm', fetchMock).extract({ pages: [page], memberName: 'A', locale: 'en' })
    expect(r.result.documentType).toBe('other')
    expect(calls).toBe(2)
  })
  test('4xx fails without retry, as trouble with the request and not an unreadable document', async () => {
    let calls = 0
    const fetchMock = (async () => {
      calls++
      return new Response('{}', { status: 400 })
    }) as unknown as typeof fetch
    const err = await new OpenAIExtractor('k', 'm', fetchMock)
      .extract({ pages: [page], memberName: 'A', locale: 'en' })
      .catch((e) => e)
    expect(err).toBeInstanceOf(Error)
    expect(err).not.toBeInstanceOf(ExtractionFailed)
    expect(calls).toBe(1)
  })
  test('a dropped connection or a gateway error page is tried once more', async () => {
    for (const first of [
      () => Promise.reject(new TypeError('fetch failed')),
      () => Promise.resolve(new Response('<html>502 Bad Gateway</html>', { status: 502 })),
      () => Promise.resolve(new Response('cut sho', { status: 200 })),
    ]) {
      let calls = 0
      const fetchMock = (async () => {
        calls++
        return calls === 1 ? first() : ok(JSON.stringify(emptyExtraction()))
      }) as unknown as typeof fetch
      const r = await new OpenAIExtractor('k', 'm', fetchMock).extract({ pages: [page], memberName: 'A', locale: 'en' })
      expect(r.result.documentType).toBe('other')
      expect(calls).toBe(2)
    }
  })
  test('the network down twice is an error, not an unreadable document', async () => {
    let calls = 0
    const fetchMock = (async () => {
      calls++
      throw new TypeError('fetch failed')
    }) as unknown as typeof fetch
    const err = await new OpenAIExtractor('k', 'm', fetchMock)
      .extract({ pages: [page], memberName: 'A', locale: 'en' })
      .catch((e) => e)
    expect(err).not.toBeInstanceOf(ExtractionFailed)
    expect(calls).toBe(2)
  })
  test('stopped from outside (the job ran out of time): the call ends at once and is not tried again', async () => {
    let calls = 0
    const fetchMock = ((_url: string, init: RequestInit) => {
      calls++
      return new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(init.signal?.reason)))
    }) as unknown as typeof fetch
    const ctrl = new AbortController()
    const run = new OpenAIExtractor('k', 'm', fetchMock).extract({
      pages: [page],
      memberName: 'A',
      locale: 'en',
      signal: ctrl.signal,
    })
    ctrl.abort(new Error('job timeout'))
    await expect(run).rejects.toThrow('job timeout')
    expect(calls).toBe(1)
  })

  test('effort none leaves reasoning out (models without reasoning)', async () => {
    let sent: Record<string, unknown> = {}
    const fetchMock = (async (_url: string, init: RequestInit) => {
      sent = JSON.parse(String(init.body))
      return ok(JSON.stringify(emptyExtraction('bill')))
    }) as unknown as typeof fetch
    await new OpenAIExtractor('k', 'gpt-x', fetchMock, 'none').extract({
      pages: [page],
      memberName: 'Ammu',
      locale: 'bn',
      typeHint: null,
    })
    expect('reasoning' in sent).toBe(false)
  })

  test('second look sends the candidates and the pages; reads the picks', async () => {
    let sent: Record<string, unknown> = {}
    const fetchMock = (async (_url: string, init: RequestInit) => {
      sent = JSON.parse(String(init.body))
      return ok(JSON.stringify({ picks: [{ line: 1, choice: 2 }] }))
    }) as unknown as typeof fetch
    const r = await new OpenAIExtractor('k', 'gpt-x', fetchMock).pickMedicines({
      pages: [page],
      items: [{ rawText: 'Fexo 120', candidates: ['Fexo 180 mg', 'Fexo 120 mg'] }],
    })
    expect(r.picks).toEqual([1])
    expect(sent.prompt_cache_key).toMatch(/^medicine-pick-[0-9a-f]{8}$/)
    expect((sent.text as { format: { strict: boolean } }).format.strict).toBe(true)
    expect(JSON.stringify(sent)).toContain('2. Fexo 120 mg')
    expect(JSON.stringify(sent)).toContain('Page 1 of 1')
    expect(sent.store).toBe(false)
  })

  test('second look with an unreadable answer leaves every line as it was', async () => {
    const fetchMock = (async () => ok('not json')) as unknown as typeof fetch
    const r = await new OpenAIExtractor('k', 'gpt-x', fetchMock).pickMedicines({
      pages: [page],
      items: [{ rawText: 'A', candidates: ['A 1'] }],
    })
    expect(r.picks).toEqual([null])
  })
})
