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

/** OpenAI Responses API with strict JSON-schema output, `store: false`, 150 s timeout, retries per 05 §1.2. */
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

  /** One Responses API request; returns the output text. Errors on 5xx/429 are marked retryable. */
  private async send(body: Record<string, unknown>, promptVersion: string): Promise<{ text: string; usage: Usage }> {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
    try {
      const res = await this.fetchImpl('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          store: false,
          ...(this.effort === 'none' ? {} : { reasoning: { effort: this.effort } }),
          ...body,
        }),
        signal: ctrl.signal,
      })
      const json = (await res.json()) as ResponsesApiResult
      if (!res.ok) {
        const err = new Error(`openai ${res.status}: ${json.error?.message ?? ''}`) as Error & { retryable?: boolean }
        err.retryable = res.status >= 500 || res.status === 429
        throw err
      }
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
    } finally {
      clearTimeout(timer)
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
    )
  }

  /** Second look at unsure medicine lines against register candidates (one request for all lines). */
  async pickMedicines(input: { pages: ExtractionPage[]; items: MedicinePickItem[] }) {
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
    let attempt: { text: string; usage: Usage }
    try {
      attempt = await this.call(input, null)
    } catch (e) {
      const err = e as Error & { retryable?: boolean }
      if (!(err.retryable || err.name === 'AbortError')) throw new ExtractionFailed(err.message)
      attempt = await this.call(input, null) // one automatic retry on 5xx / timeout
    }
    add(attempt.usage)
    let parsed = ExtractionResult.safeParse(safeJson(attempt.text))
    if (!parsed.success) {
      const again = await this.call(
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

function safeJson(t: string): unknown {
  try {
    return JSON.parse(t)
  } catch {
    return null
  }
}
