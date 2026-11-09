import type { Titler } from '../types'

/** First words of the question (≤ 6), without trailing punctuation. */
export class FakeTitler implements Titler {
  async title({ question }: { question: string }): Promise<string> {
    return question
      .replace(/[?？।!.]+$/u, '')
      .trim()
      .split(/\s+/)
      .slice(0, 6)
      .join(' ')
  }
}
