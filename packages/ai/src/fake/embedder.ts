import { toLatinDigits } from '@jotno/shared/digits'
import type { Embedder, Usage } from '../types'

/** FNV-1a 32-bit. */
function hash(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

export function tokens(text: string): string[] {
  return toLatinDigits(text)
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((t) => t.length >= 2)
}

/**
 * Deterministic embedder (05 §8): a hashed bag of normalised tokens, L2-normalised. Texts sharing
 * words point the same way, so the vector branch of hybrid search is exercised without a network.
 */
export class FakeEmbedder implements Embedder {
  constructor(readonly dimensions = 1536) {}
  async embed(texts: string[]): Promise<{ vectors: number[][]; usage: Usage }> {
    const vectors = texts.map((t) => {
      const v = new Array<number>(this.dimensions).fill(0)
      for (const tok of tokens(t)) {
        const h = hash(tok)
        v[h % this.dimensions] = (v[h % this.dimensions] ?? 0) + ((h >>> 16) & 1 ? 1 : -1)
      }
      const norm = Math.hypot(...v) || 1
      return v.map((x) => x / norm)
    })
    return { vectors, usage: { inputTokens: 0, outputTokens: 0, model: 'fake-embedder', provider: 'fake' } }
  }
}
