import Anthropic from '@anthropic-ai/sdk'
import type { ChatModel, ChatRunInput, Usage } from '../types'

const REFUSED = {
  bn: 'দুঃখিত, এই প্রশ্নের উত্তর দিতে পারছি না।',
  en: "Sorry, I can't help with that question.",
}

/**
 * Claude chat with server-side tools (05 §6). Manual streaming loop: text deltas go straight to
 * `onText`; tool calls run through `callTool` (the API validates arguments and applies the asking
 * user's authz). Refusals fall back server-side (`fallbacks: "default"`).
 */
export class AnthropicChatModel implements ChatModel {
  private readonly client: Anthropic

  constructor(
    apiKey: string,
    private readonly model: string,
  ) {
    this.client = new Anthropic({ apiKey, maxRetries: 2 })
  }

  async run(input: ChatRunInput): Promise<{ text: string; usage: Usage }> {
    const tools: Anthropic.Beta.BetaTool[] = input.tools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.inputSchema as Anthropic.Beta.BetaTool.InputSchema,
      eager_input_streaming: true,
    }))
    const messages: Anthropic.Beta.BetaMessageParam[] = input.history.map((h) => ({
      role: h.role,
      content: h.content,
    }))
    const usage: Usage = { inputTokens: 0, outputTokens: 0, cachedTokens: 0, model: this.model, provider: 'anthropic' }
    let text = ''
    const maxRounds = input.maxRounds ?? 8
    let jsonRetries = 0

    for (let round = 0; round <= maxRounds; round++) {
      const stream = this.client.beta.messages.stream(
        {
          model: this.model,
          max_tokens: input.maxTokens ?? 1500,
          system: [{ type: 'text', text: input.system, cache_control: { type: 'ephemeral' } }],
          output_config: { effort: 'medium' },
          // the last round may not call tools, so the model has to answer
          tools: round < maxRounds ? tools : [],
          messages,
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
        },
        { signal: input.signal },
      )
      stream.on('text', (delta) => {
        text += delta
        input.onText(delta)
      })
      let message: Anthropic.Beta.BetaMessage
      try {
        message = await stream.finalMessage()
        jsonRetries = 0
      } catch (err) {
        // only an unparseable streamed tool input is re-issued; API errors and aborts propagate
        if (err instanceof Anthropic.APIError || input.signal?.aborted || jsonRetries++ >= 2) throw err
        round--
        continue
      }
      usage.inputTokens += message.usage.input_tokens
      usage.outputTokens += message.usage.output_tokens
      usage.cachedTokens = (usage.cachedTokens ?? 0) + (message.usage.cache_read_input_tokens ?? 0)
      usage.model = message.model

      if (message.stop_reason === 'refusal') {
        const note = REFUSED[input.locale]
        text += note
        input.onText(note)
        break
      }
      if (message.stop_reason === 'pause_turn') {
        messages.push({ role: 'assistant', content: message.content })
        continue
      }
      const calls = message.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use')
      if (!calls.length || message.stop_reason === 'end_turn') break
      if (message.stop_reason === 'max_tokens') break // never run a tool on a truncated input

      messages.push({ role: 'assistant', content: message.content })
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = []
      for (const call of calls) {
        try {
          const out = await input.callTool(call.name, (call.input ?? {}) as Record<string, unknown>)
          results.push({ type: 'tool_result', tool_use_id: call.id, content: JSON.stringify(out) })
        } catch (e) {
          results.push({
            type: 'tool_result',
            tool_use_id: call.id,
            is_error: true,
            content: e instanceof Error ? e.message : 'tool failed',
          })
        }
      }
      // all results of one turn go back in a single user message
      messages.push({ role: 'user', content: results })
    }
    return { text, usage }
  }
}
