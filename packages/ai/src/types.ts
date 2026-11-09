/** Provider interfaces (05-ai-pipeline.md). Implementations: openai/*, anthropic/*, fake/*. */
import type { ExtractionResult } from './extraction/schema'

export type Usage = {
  inputTokens: number
  outputTokens: number
  cachedTokens?: number
  model: string
  provider: 'openai' | 'anthropic' | 'fake'
}

export type ExtractionPage = { mime: 'image/jpeg' | 'image/webp' | 'image/png'; data: Uint8Array; originalName: string }
export type ExtractInput = {
  pages: ExtractionPage[]
  typeHint?: 'prescription' | 'test_report' | 'bill' | 'other' | null
  memberName: string
  locale: 'bn' | 'en'
}

export interface DocumentExtractor {
  extract(input: ExtractInput): Promise<{ result: ExtractionResult; usage: Usage }>
}

export interface Embedder {
  embed(texts: string[]): Promise<number[][]>
  readonly dimensions: number
}

export class ExtractionFailed extends Error {}
