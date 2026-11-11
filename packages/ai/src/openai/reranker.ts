import { z } from 'zod'
import { toStrictSchema } from '../extraction/json-schema'
import { RERANK_PROMPT, RERANK_PROMPT_VERSION } from '../prompts/rerank'
import type { Reranker, Usage } from '../types'

const Ranked = z.object({ ranked: z.array(z.number().int()) })
/** Each excerpt is cut to this many characters: enough to judge, cheap to send. */
const DOC_CHARS = 1200

type Result = {
  output?: { content?: { type: string; text?: string }[] }[]
  usage?: { input_tokens?: number; output_tokens?: number; input_tokens_details?: { cached_tokens?: number } }
}

/** Indexes the model returned, in its order: in range, no repeats, at most `top`. */
export function readOrder(ranked: number[], count: number, top: number): number[] {
  const seen = new Set<number>()
  const out: number[] = []
  for (const n of ranked) {
    const i = n - 1
    if (i < 0 || i >= count || seen.has(i)) continue
    seen.add(i)
    out.push(i)
    if (out.length === top) break
  }
  return out
}

/** Reranks chat search hits with the small model (05 §6.1); `store: false`, short timeout. */
export class OpenAIReranker implements Reranker {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async rerank(input: { query: string; docs: string[]; top: number }): Promise<{ order: number[]; usage: Usage }> {
    const excerpts = input.docs.map((d, i) => `[${i + 1}]\n${d.slice(0, DOC_CHARS)}`).join('\n\n')
    const res = await this.fetchImpl('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        store: false,
        prompt_cache_key: `rerank-${RERANK_PROMPT_VERSION}`,
        instructions: RERANK_PROMPT,
        input: [
          {
            role: 'user',
            content: `Search: ${input.query.slice(0, 200)}\nReturn at most ${input.top} numbers.\n\n${excerpts}`,
          },
        ],
        text: {
          format: {
            type: 'json_schema',
            name: 'ranked',
            strict: true,
            schema: toStrictSchema(z.toJSONSchema(Ranked, { target: 'draft-7' })),
          },
        },
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`openai ${res.status}`)
    const json = (await res.json()) as Result
    const text = json.output?.flatMap((o) => o.content ?? []).find((c) => c.type === 'output_text')?.text ?? ''
    let ranked: number[] = []
    try {
      ranked = Ranked.parse(JSON.parse(text)).ranked
    } catch {
      throw new Error('rerank answer unreadable')
    }
    return {
      order: readOrder(ranked, input.docs.length, input.top),
      usage: {
        inputTokens: json.usage?.input_tokens ?? 0,
        outputTokens: json.usage?.output_tokens ?? 0,
        cachedTokens: json.usage?.input_tokens_details?.cached_tokens ?? 0,
        model: this.model,
        provider: 'openai',
        promptVersion: RERANK_PROMPT_VERSION,
      },
    }
  }
}
