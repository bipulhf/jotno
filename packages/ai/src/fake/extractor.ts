import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ExtractionResult, emptyExtraction } from '../extraction/schema'
import { type DocumentExtractor, type ExtractInput, ExtractionFailed, type Usage } from '../types'

const usage: Usage = { inputTokens: 0, outputTokens: 0, model: 'fake-extractor', provider: 'fake' }

/**
 * Deterministic extractor for tests (05 §8): the fixture is chosen by page 1's original file name.
 * `fail-…` throws, `slow-…` waits 3 s, unknown names → generic low-confidence "other".
 */
export class FakeExtractor implements DocumentExtractor {
  constructor(private readonly fixturesDir: string) {}

  async extract(input: ExtractInput) {
    const name = (input.pages[0]?.originalName ?? '').replace(/\.[^.]+$/, '')
    if (name.startsWith('fail-')) throw new ExtractionFailed('fake: unreadable document')
    if (name.startsWith('slow-')) await Bun.sleep(3000)
    try {
      const raw = await readFile(join(this.fixturesDir, 'extractions', `${name}.json`), 'utf8')
      return { result: ExtractionResult.parse(JSON.parse(raw)), usage }
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      const r = emptyExtraction(input.typeHint ?? 'other')
      r.documentTypeConfidence = 0.4
      r.otherSummary = null
      r.fieldConfidence = [{ path: 'documentDate', confidence: 0.3 }]
      r.unreadable = ['most of the page']
      return { result: r, usage }
    }
  }
}
