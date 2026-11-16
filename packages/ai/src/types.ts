/** Provider interfaces (05-ai-pipeline.md). Implementations: openai/*, anthropic/*, fake/*. */
import type { ExtractionResult } from './extraction/schema'

export type Usage = {
  inputTokens: number
  outputTokens: number
  cachedTokens?: number
  model: string
  provider: 'openai' | 'anthropic' | 'fake'
  /** Hash of the prompt this call used (prompts/version.ts), so stats can compare prompt changes. */
  promptVersion?: string
}

export type ExtractionPage = { mime: 'image/jpeg' | 'image/webp' | 'image/png'; data: Uint8Array; originalName: string }
export type ExtractInput = {
  pages: ExtractionPage[]
  typeHint?: 'prescription' | 'test_report' | 'bill' | 'other' | null
  memberName: string
  locale: 'bn' | 'en'
  /** Stops the reading when aborted (the job ran out of time); the call then throws at once, with no retry. */
  signal?: AbortSignal | undefined
}

/** One unsure medicine line and the register products it might be ("Napa 500 mg tablet (Paracetamol)"). */
export type MedicinePickItem = { rawText: string; candidates: string[] }

export interface DocumentExtractor {
  extract(input: ExtractInput): Promise<{ result: ExtractionResult; usage: Usage }>
  /**
   * Second look at unsure medicine lines: for each item, the 0-based index of the candidate written on the
   * paper, or null when none is. Optional: providers without it skip the second look.
   */
  pickMedicines?(input: {
    pages: ExtractionPage[]
    items: MedicinePickItem[]
    signal?: AbortSignal | undefined
  }): Promise<{ picks: (number | null)[]; usage: Usage }>
}

export interface Embedder {
  /** One vector per text, in order, with the tokens the call used. */
  embed(texts: string[]): Promise<{ vectors: number[][]; usage: Usage }>
  readonly dimensions: number
}

/**
 * The model answered but could not read the document (its answer did not fit the schema, twice). Trouble reaching
 * the model (network, time limit, a refused request) is an ordinary error instead, so the two are told apart.
 */
export class ExtractionFailed extends Error {}

/** A tool the chat model may call; executed server-side with the asking user's authz (05 §6). */
export type ChatToolDef = { name: string; description: string; inputSchema: Record<string, unknown> }
export type ChatTurn = { role: 'user' | 'assistant'; content: string }

export type ChatRunInput = {
  system: string
  history: ChatTurn[]
  tools: ChatToolDef[]
  /** Runs one tool call; the result is JSON-serialisable. */
  callTool: (name: string, args: Record<string, unknown>) => Promise<unknown>
  /** Streamed answer text (citation markers included, the server rewrites them). */
  onText: (delta: string) => void
  signal?: AbortSignal | undefined
  maxRounds?: number
  maxTokens?: number
  locale: 'bn' | 'en'
  /** Records the user attached to this question, as JSON (already checked against what the user may see). */
  attachments?: string | undefined
  /** Reasoning this question needs at least; the model's own setting wins when it is higher. */
  minEffort?: 'low' | 'medium' | 'high' | undefined
  /** Groups requests that share a prompt prefix so the provider's prompt cache hits more often (no personal data). */
  cacheKey?: string | undefined
}

export interface ChatModel {
  run(input: ChatRunInput): Promise<{ text: string; usage: Usage }>
}

/**
 * A chat run that ended early (the model failed, or the run was stopped). Carries the tokens of the rounds that
 * did finish, so their cost is still recorded.
 */
export class ChatRunFailed extends Error {
  constructor(
    message: string,
    readonly usage: Usage,
    options?: ErrorOptions,
  ) {
    super(message, options)
  }
}

/**
 * Orders search hits by relevance to the query. `order` holds indexes into `docs`, best first, at most `top`
 * of them; documents left out were judged not relevant.
 */
export interface Reranker {
  rerank(input: { query: string; docs: string[]; top: number }): Promise<{ order: number[]; usage: Usage }>
}

/** ≤ 6-word thread title from the first exchange (05 §6.4). */
export interface Titler {
  title(input: { question: string; answer: string; locale: 'bn' | 'en' }): Promise<{ title: string; usage: Usage }>
}

/** Input to the doctor share summary (05 §7): structured facts only, never images or free AI text. */
export type SummaryInput = {
  patient: { name: string; age: number | null; sex: string | null; bloodGroup: string | null }
  allergies: string[]
  conditions: string[]
  medicines: { name: string; strength: string | null; pattern: string | null; since: string | null }[]
  abnormalLabs: { date: string; test: string; value: string; range: string | null; flag: string }[]
  visits: { date: string; doctor: string | null; specialty: string | null; diagnosis: string | null }[]
}

export interface Summarizer {
  doctorSummary(input: SummaryInput): Promise<{ markdown: string; usage: Usage }>
}
