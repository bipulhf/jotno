import { toLatinDigits } from '../digits'

/** 05 §4.1: trim, Bangla digits → Latin, lower-case, collapse spaces. */
export function normalizeQuery(q: string): string {
  return toLatinDigits(q).trim().toLowerCase().replace(/\s+/g, ' ')
}

/**
 * Reciprocal rank fusion (05 §4.4): score = Σ 1/(k + rank). Lists hold record ids in rank order
 * (rank 1 first); a record appearing in several lists adds up. Ties keep first-seen order.
 */
export function reciprocalRankFusion(lists: readonly (readonly string[])[], k = 60): { id: string; score: number }[] {
  const score = new Map<string, number>()
  for (const list of lists) {
    const seen = new Set<string>()
    list.forEach((id, i) => {
      if (seen.has(id)) return
      seen.add(id)
      score.set(id, (score.get(id) ?? 0) + 1 / (k + i + 1))
    })
  }
  return [...score.entries()].map(([id, s]) => ({ id, score: s })).sort((a, b) => b.score - a.score)
}

/** Query terms worth highlighting (≥ 2 chars, no pure punctuation). */
export function highlightTerms(q: string): string[] {
  return [
    ...new Set(
      normalizeQuery(q)
        .split(/[^\p{L}\p{M}\p{N}]+/u)
        .filter((t) => t.length >= 2),
    ),
  ]
}
