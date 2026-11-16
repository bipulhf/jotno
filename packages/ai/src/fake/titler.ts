import type { Titler, Usage } from '../types'

const usage: Usage = { inputTokens: 0, outputTokens: 0, model: 'fake-titler', provider: 'fake' }

/** First words of the question (≤ 6), without trailing punctuation. */
export class FakeTitler implements Titler {
  async title({ question }: { question: string }): Promise<{ title: string; usage: Usage }> {
    const title = question
      .replace(/[?？।!.]+$/u, '')
      .trim()
      .split(/\s+/)
      .slice(0, 6)
      .join(' ')
    return { title, usage }
  }
}
