import type { Embedder } from '../types'

/** OpenAI embeddings (05 §3): batched, 30 s timeout; dimensions fixed by the column (1536). */
export class OpenAIEmbedder implements Embedder {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    readonly dimensions = 1536,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async embed(texts: string[]): Promise<number[][]> {
    if (!texts.length) return []
    const res = await this.fetchImpl('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: this.model, input: texts, dimensions: this.dimensions }),
      signal: AbortSignal.timeout(30_000),
    })
    const json = (await res.json()) as { data?: { index: number; embedding: number[] }[]; error?: { message?: string } }
    if (!res.ok || !json.data) throw new Error(`openai embeddings ${res.status}: ${json.error?.message ?? ''}`)
    return [...json.data].sort((a, b) => a.index - b.index).map((d) => d.embedding)
  }
}
