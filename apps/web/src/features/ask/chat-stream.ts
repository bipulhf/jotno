import { isApiErrorBody } from '@jotno/shared/errors'
import type { ChatStreamEvent } from '@jotno/shared/types/chat'
import { ApiError } from '~/lib/api'

/** Parse an SSE body ("event: …\ndata: {json}\n\n" blocks) into chat events. */
export function parseSseBlocks(buffer: string): { events: ChatStreamEvent[]; rest: string } {
  const events: ChatStreamEvent[] = []
  const blocks = buffer.split('\n\n')
  const rest = blocks.pop() ?? ''
  for (const b of blocks) {
    const data = b
      .split('\n')
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trimStart())
      .join('\n')
    if (!data) continue
    try {
      events.push(JSON.parse(data) as ChatStreamEvent)
    } catch {
      // a malformed block is skipped; the stream continues
    }
  }
  return { events, rest }
}

/**
 * How a streamed answer ended for this screen: `finished` (the server sent its last event), `stopped` (the person
 * stopped it here) or `interrupted` (the connection dropped; the answer goes on at the server and is picked up
 * from the thread).
 */
export type StreamOutcome = 'finished' | 'stopped' | 'interrupted'

/** POST a question and feed streamed events to `on`. Quota / rate limits arrive as ApiError before streaming. */
export async function streamAnswer(
  threadId: string,
  text: string,
  recordIds: string[],
  on: (e: ChatStreamEvent) => void,
  signal: AbortSignal,
): Promise<StreamOutcome> {
  let res: Response
  try {
    res = await fetch(`/api/v1/chat/threads/${threadId}/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'text/event-stream', 'x-jotno': '1' },
      body: JSON.stringify(recordIds.length ? { text, recordIds } : { text }),
      credentials: 'same-origin',
      signal,
    })
  } catch {
    if (signal.aborted) return 'stopped'
    throw new ApiError(0, 'NETWORK', 'Network error')
  }
  if (!res.ok || !res.body) {
    const data: unknown = await res.json().catch(() => null)
    if (isApiErrorBody(data)) {
      const { code, message, field, retryAfterSec } = data.error
      throw new ApiError(res.status, code, message, field, retryAfterSec)
    }
    throw new ApiError(res.status, 'INTERNAL', `HTTP ${res.status}`)
  }
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  let finished = false
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buf += dec.decode(value, { stream: true })
      const { events, rest } = parseSseBlocks(buf)
      buf = rest
      for (const e of events) {
        if (e.type === 'done' || e.type === 'error') finished = true
        on(e)
      }
    }
  } catch {
    // a read that fails is a dropped connection unless the person stopped it
  }
  if (finished) return 'finished'
  return signal.aborted ? 'stopped' : 'interrupted'
}
