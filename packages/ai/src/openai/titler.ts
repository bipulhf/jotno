import type { Titler, Usage } from '../types'

/** ≤ 6-word thread title with the small model (05 §6.4); not counted against the quota. */
export class OpenAITitler implements Titler {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async title({
    question,
    answer,
    locale,
  }: {
    question: string
    answer: string
    locale: 'bn' | 'en'
  }): Promise<{ title: string; usage: Usage }> {
    const res = await this.fetchImpl('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        store: false,
        max_output_tokens: 30,
        input: [
          {
            role: 'system',
            content: `Write a title of at most 6 words for this conversation, in ${locale === 'bn' ? 'Bangla' : 'English'}. Reply with the title only, no quotes or punctuation at the end.`,
          },
          { role: 'user', content: `Question: ${question.slice(0, 500)}\nAnswer: ${answer.slice(0, 500)}` },
        ],
      }),
      signal: AbortSignal.timeout(15_000),
    })
    const json = (await res.json()) as {
      output?: { content?: { type: string; text?: string }[] }[]
      usage?: { input_tokens?: number; output_tokens?: number; input_tokens_details?: { cached_tokens?: number } }
    }
    const text = json.output?.flatMap((o) => o.content ?? []).find((c) => c.type === 'output_text')?.text ?? ''
    const title = text
      .replace(/["“”।.]+$/u, '')
      .trim()
      .split(/\s+/)
      .slice(0, 6)
      .join(' ')
    return {
      title,
      usage: {
        inputTokens: json.usage?.input_tokens ?? 0,
        outputTokens: json.usage?.output_tokens ?? 0,
        cachedTokens: json.usage?.input_tokens_details?.cached_tokens ?? 0,
        model: this.model,
        provider: 'openai',
      },
    }
  }
}
