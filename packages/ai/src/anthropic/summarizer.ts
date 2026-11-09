import { readFileSync } from 'node:fs'
import Anthropic from '@anthropic-ai/sdk'
import type { Summarizer, SummaryInput, Usage } from '../types'

const SUMMARY_PROMPT = readFileSync(new URL('../prompts/summary.md', import.meta.url), 'utf8')

/** Doctor share summary with Claude (05 §7). The worker falls back to "failed" if this throws. */
export class AnthropicSummarizer implements Summarizer {
  private readonly client: Anthropic

  constructor(
    apiKey: string,
    private readonly model: string,
  ) {
    this.client = new Anthropic({ apiKey, maxRetries: 2 })
  }

  async doctorSummary(input: SummaryInput): Promise<{ markdown: string; usage: Usage }> {
    const message = await this.client.beta.messages.create({
      model: this.model,
      max_tokens: 1500,
      system: [{ type: 'text', text: SUMMARY_PROMPT, cache_control: { type: 'ephemeral' } }],
      output_config: { effort: 'low' },
      messages: [{ role: 'user', content: JSON.stringify(input) }],
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    })
    if (message.stop_reason === 'refusal') throw new Error('summary refused')
    const markdown = message.content
      .flatMap((b) => (b.type === 'text' ? [b.text] : []))
      .join('')
      .trim()
    if (!markdown) throw new Error('empty summary')
    return {
      markdown,
      usage: {
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
        cachedTokens: message.usage.cache_read_input_tokens ?? 0,
        model: message.model,
        provider: 'anthropic',
      },
    }
  }
}
