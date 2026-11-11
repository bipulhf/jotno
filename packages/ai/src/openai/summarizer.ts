import { SUMMARY_PROMPT, SUMMARY_PROMPT_VERSION } from '../prompts/summary'
import type { Summarizer, SummaryInput, Usage } from '../types'

type Response = {
  status?: string
  output?: { type?: string; content?: { type: string; text?: string }[] }[]
  usage?: { input_tokens?: number; output_tokens?: number; input_tokens_details?: { cached_tokens?: number } }
}

/** Doctor share summary on the OpenAI Responses API (05 §7), nothing stored at OpenAI. Throws on failure. */
export class OpenAISummarizer implements Summarizer {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async doctorSummary(input: SummaryInput): Promise<{ markdown: string; usage: Usage }> {
    const res = await this.fetchImpl('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        store: false,
        prompt_cache_key: `summary-${SUMMARY_PROMPT_VERSION}`,
        instructions: SUMMARY_PROMPT,
        input: [{ role: 'user', content: JSON.stringify(input) }],
        reasoning: { effort: 'low' },
        max_output_tokens: 8000,
      }),
      signal: AbortSignal.timeout(120_000),
    })
    if (!res.ok) throw new Error(`openai ${res.status}`)
    const json = (await res.json()) as Response
    if (json.output?.some((o) => o.content?.some((c) => c.type === 'refusal'))) throw new Error('summary refused')
    const markdown = (json.output ?? [])
      .flatMap((o) => o.content ?? [])
      .filter((c) => c.type === 'output_text')
      .map((c) => c.text ?? '')
      .join('')
      .trim()
    if (!markdown) throw new Error('empty summary')
    return {
      markdown,
      usage: {
        inputTokens: json.usage?.input_tokens ?? 0,
        outputTokens: json.usage?.output_tokens ?? 0,
        cachedTokens: json.usage?.input_tokens_details?.cached_tokens ?? 0,
        model: this.model,
        provider: 'openai',
        promptVersion: SUMMARY_PROMPT_VERSION,
      },
    }
  }
}
