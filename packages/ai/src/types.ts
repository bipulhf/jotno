/** Provider interfaces (05-ai-pipeline.md). Implementations: openai/*, anthropic/*, fake/*. */
export type Usage = {
  inputTokens: number
  outputTokens: number
  cachedTokens?: number
  model: string
  provider: 'openai' | 'anthropic' | 'fake'
}

export interface Embedder {
  embed(texts: string[]): Promise<number[][]>
  readonly dimensions: number
}
