import { extractionJsonSchema } from '../extraction/json-schema'
import { MedicinePicks, medicinePickJsonSchema, medicinePickText, readPicks } from '../extraction/medicine-pick'
import { ExtractionResult } from '../extraction/schema'
import { EXTRACTION_PROMPT_VERSION, EXTRACTION_PROMPT as PROMPT } from '../prompts/extraction'
import { MEDICINE_PICK_PROMPT, MEDICINE_PICK_PROMPT_VERSION } from '../prompts/medicine-pick'
import {
  type DocumentExtractor,
  type ExtractInput,
  ExtractionFailed,
  type ExtractionPage,
  type MedicinePickItem,
  type Usage,
} from '../types'

const MAX_AI_PAGES = 10
/** Reasoning on handwriting takes longer than the 90 s the spec first set (05 §1.2). */
const TIMEOUT_MS = 150_000

export type ExtractionEffort = 'none' | 'low' | 'medium' | 'high'

type ResponsesApiResult = {
  output?: { type: string; content?: { type: string; text?: string }[] }[]
  usage?: { input_tokens?: number; output_tokens?: number; input_tokens_details?: { cached_tokens?: number } }
  error?: { message?: string }
}

const toBase64 = (b: Uint8Array) => Buffer.from(b).toString('base64')

/** OpenAI Responses API with strict JSON-schema output, `store: false`, 150 s per call, retries per 05 §1.2. */
export class OpenAIExtractor implements DocumentExtractor {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly effort: ExtractionEffort = 'medium',
  ) {}

  /** Page images in order, each after a "Page i of N" label. */
  private pageContent(pages: ExtractionPage[]) {
    return pages.flatMap((p, i) => [
      { type: 'input_text', text: `Page ${i + 1} of ${pages.length}` },
      { type: 'input_image', image_url: `data:${p.mime};base64,${toBase64(p.data)}`, detail: 'high' },
    ])
  }

  /**
   * One Responses API request; returns the output text. Trouble that may pass on its own (5xx, 429, a dropped
   * connection, the per-call time limit, a body that is not JSON) is marked `retryable`. An abort from `outer`
   * (the job ran out of time) is never retried.
   */
  private async send(
    body: Record<string, unknown>,
    promptVersion: string,
    outer?: AbortSignal,
  ): Promise<{ text: string; usage: Usage }> {
    const perCall = AbortSignal.timeout(TIMEOUT_MS)
    let res: Response
    let raw: string
    try {
      res = await this.fetchImpl('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          store: false,
          ...(this.effort === 'none' ? {} : { reasoning: { effort: this.effort } }),
          ...body,
        }),
        signal: outer ? AbortSignal.any([perCall, outer]) : perCall,
      })
      raw = await res.text()
    } catch (e) {
      if (outer?.aborted) throw e
      throw retryable(e instanceof Error ? e.message : 'request failed')
    }
    let json: ResponsesApiResult | null = null
    try {
      json = JSON.parse(raw) as ResponsesApiResult
    } catch {
      /* a gateway's error page, or a body cut short */
    }
    if (!res.ok) {
      const err = new Error(`openai ${res.status}: ${json?.error?.message ?? ''}`) as RetryableError
      err.retryable = res.status >= 500 || res.status === 429
      throw err
    }
    if (!json) throw retryable('openai answer was not JSON')
    const text = json.output?.flatMap((o) => o.content ?? []).find((c) => c.type === 'output_text')?.text ?? ''
    return {
      text,
      usage: {
        inputTokens: json.usage?.input_tokens ?? 0,
        outputTokens: json.usage?.output_tokens ?? 0,
        cachedTokens: json.usage?.input_tokens_details?.cached_tokens ?? 0,
        model: this.model,
        provider: 'openai',
        promptVersion,
      },
    }
  }

  private call(input: ExtractInput, fixHint: string | null): Promise<{ text: string; usage: Usage }> {
    const pages = input.pages.slice(0, MAX_AI_PAGES)
    const user = `Patient profile selected by the user: ${input.memberName}. Type hint: ${input.typeHint ?? 'none'}. ${pages.length} page(s) follow.${fixHint ? `\n\nYour previous answer failed validation: ${fixHint}. Return valid JSON for the schema.` : ''}`
    return this.send(
      {
        // the system prompt and schema are the same for every document: one cache group for all
        prompt_cache_key: `extraction-${EXTRACTION_PROMPT_VERSION}`,
        input: [
          { role: 'system', content: [{ type: 'input_text', text: PROMPT }] },
          { role: 'user', content: [{ type: 'input_text', text: user }, ...this.pageContent(pages)] },
        ],
        text: {
          format: { type: 'json_schema', name: 'medical_document', strict: true, schema: extractionJsonSchema() },
        },
      },
      EXTRACTION_PROMPT_VERSION,
      input.signal,
    )
  }

  /** One reading request, tried once more when the first try failed in a way that may pass (05 §1.2). */
  private async callWithRetry(input: ExtractInput, fixHint: string | null): Promise<{ text: string; usage: Usage }> {
    try {
      return await this.call(input, fixHint)
    } catch (e) {
      if (!(e as RetryableError).retryable || input.signal?.aborted) throw e
      return this.call(input, fixHint)
    }
  }

  /** Second look at unsure medicine lines against register candidates (one request for all lines). */
  async pickMedicines(input: { pages: ExtractionPage[]; items: MedicinePickItem[]; signal?: AbortSignal | undefined }) {
    const r = await this.send(
      {
        prompt_cache_key: `medicine-pick-${MEDICINE_PICK_PROMPT_VERSION}`,
        input: [
          { role: 'system', content: [{ type: 'input_text', text: MEDICINE_PICK_PROMPT }] },
          {
            role: 'user',
            content: [
              { type: 'input_text', text: medicinePickText(input.items) },
              ...this.pageContent(input.pages.slice(0, MAX_AI_PAGES)),
            ],
          },
        ],
        text: {
          format: { type: 'json_schema', name: 'medicine_picks', strict: true, schema: medicinePickJsonSchema() },
        },
      },
      MEDICINE_PICK_PROMPT_VERSION,
      input.signal,
    )
    const parsed = MedicinePicks.safeParse(safeJson(r.text))
    return { picks: parsed.success ? readPicks(input.items, parsed.data) : input.items.map(() => null), usage: r.usage }
  }

  async extract(input: ExtractInput) {
    let usage: Usage = {
      inputTokens: 0,
      outputTokens: 0,
      model: this.model,
      provider: 'openai',
      promptVersion: EXTRACTION_PROMPT_VERSION,
    }
    const add = (u: Usage) => {
      usage = {
        ...usage,
        inputTokens: usage.inputTokens + u.inputTokens,
        outputTokens: usage.outputTokens + u.outputTokens,
        cachedTokens: (usage.cachedTokens ?? 0) + (u.cachedTokens ?? 0),
      }
    }
    const attempt = await this.callWithRetry(input, null)
    add(attempt.usage)
    let parsed = ExtractionResult.safeParse(safeJson(attempt.text))
    if (!parsed.success) {
      const again = await this.callWithRetry(
        input,
        parsed.error.issues
          .slice(0, 5)
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; '),
      )
      add(again.usage)
      parsed = ExtractionResult.safeParse(safeJson(again.text))
      if (!parsed.success) throw new ExtractionFailed('schema validation failed twice')
    }
    return { result: parsed.data, usage }
  }
}

type RetryableError = Error & { retryable?: boolean }

function retryable(message: string): RetryableError {
  const err = new Error(message) as RetryableError
  err.retryable = true
  return err
}

function safeJson(t: string): unknown {
  try {
    return JSON.parse(t)
  } catch {
    return null
  }
}
