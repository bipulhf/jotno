import { templateSummary } from '../summary/template'
import type { Summarizer, SummaryInput, Usage } from '../types'

/** Deterministic doctor summary for tests and local dev. A patient named "fail-…" makes it throw. */
export class FakeSummarizer implements Summarizer {
  async doctorSummary(input: SummaryInput): Promise<{ markdown: string; usage: Usage }> {
    if (input.patient.name.toLowerCase().startsWith('fail-')) throw new Error('fake: summary failed')
    const markdown = templateSummary(input)
    return {
      markdown,
      usage: { inputTokens: 0, outputTokens: markdown.length, model: 'fake-summarizer', provider: 'fake' },
    }
  }
}
