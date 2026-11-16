import type { ChatStreamEvent } from '@jotno/shared/types/chat'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { ApiError } from '~/lib/api'
import { parseSseBlocks, streamAnswer } from './chat-stream'

const block = (e: ChatStreamEvent) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`
const enc = new TextEncoder()

/** A response body that sends `chunks`, then ends, breaks, or stays open until the request is aborted. */
function respond(chunks: string[], then: 'end' | 'break' | 'hang', signal?: AbortSignal) {
  const left = [...chunks]
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      const next = left.shift()
      if (next !== undefined) c.enqueue(enc.encode(next))
      else if (then === 'end') c.close()
      else if (then === 'break') c.error(new TypeError('network error'))
      else signal?.addEventListener('abort', () => c.error(new DOMException('aborted', 'AbortError')))
    },
  })
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } })
}

afterEach(() => vi.unstubAllGlobals())

describe('streamAnswer', () => {
  const run = (signal = new AbortController().signal) => {
    const seen: ChatStreamEvent[] = []
    return { seen, outcome: streamAnswer('t1', 'napa', [], (e) => seen.push(e), signal) }
  }

  test('an event split across chunks is read once it is whole', () => {
    const whole = block({ type: 'delta', text: 'Napa' })
    const half = parseSseBlocks(whole.slice(0, 20))
    expect(half.events).toEqual([])
    expect(parseSseBlocks(half.rest + whole.slice(20)).events).toEqual([{ type: 'delta', text: 'Napa' }])
  })

  test('finished: the server sent its last event', async () => {
    vi.stubGlobal('fetch', async () =>
      respond([block({ type: 'delta', text: 'Napa' }), block({ type: 'done', messageId: 'm1', title: null })], 'end'),
    )
    const r = run()
    expect(await r.outcome).toBe('finished')
    expect(r.seen.map((e) => e.type)).toEqual(['delta', 'done'])
  })

  test('interrupted: the connection broke, or closed, before the last event', async () => {
    for (const how of ['break', 'end'] as const) {
      vi.stubGlobal('fetch', async () => respond([block({ type: 'delta', text: 'Na' })], how))
      const r = run()
      expect(await r.outcome).toBe('interrupted')
      expect(r.seen).toEqual([{ type: 'delta', text: 'Na' }])
    }
  })

  test('stopped: the person stopped it here', async () => {
    const ctrl = new AbortController()
    vi.stubGlobal('fetch', async () => respond([block({ type: 'delta', text: 'Na' })], 'hang', ctrl.signal))
    const r = run(ctrl.signal)
    await vi.waitFor(() => expect(r.seen.length).toBe(1))
    ctrl.abort()
    expect(await r.outcome).toBe('stopped')
  })

  test('no response at all is a network error; a refusal keeps its code', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch')
    })
    await expect(run().outcome).rejects.toMatchObject({ code: 'NETWORK' })
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(JSON.stringify({ error: { code: 'ANSWER_IN_PROGRESS', message: 'x' } }), { status: 409 }),
    )
    const err = await run().outcome.catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ status: 409, code: 'ANSWER_IN_PROGRESS' })
  })
})
