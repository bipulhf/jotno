/**
 * `bun run eval:extraction` — live only (05 §9). Runs the OpenAI extractor over e2e/fixtures/docs and compares
 * with the expected extractions; writes eval-report.md. Skips (exit 0) without OPENAI_API_KEY / model.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseDosePattern } from '@jotno/shared/rx/dose'
import { ExtractionResult } from '../src/extraction/schema'
import { OpenAIExtractor } from '../src/openai/extractor'

const key = process.env.OPENAI_API_KEY ?? ''
const model = process.env.OPENAI_EXTRACTION_MODEL ?? ''
if (!key || !model) {
  console.log('eval:extraction skipped: set OPENAI_API_KEY and OPENAI_EXTRACTION_MODEL to run it.')
  process.exit(0)
}
const root = join(import.meta.dir, '../../../e2e/fixtures')
const effort = (['none', 'low', 'medium', 'high'] as const).find((e) => e === process.env.OPENAI_EXTRACTION_EFFORT)
const ex = new OpenAIExtractor(key, model, fetch, effort ?? 'medium')
const rows: string[] = [
  '| Document | Type | Date | Medicines (name) | Dose patterns | Test values |',
  '|---|---|---|---|---|---|',
]
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '-')

for (const file of readdirSync(join(root, 'extractions')).filter((f) => f.endsWith('.json'))) {
  const name = file.replace('.json', '')
  const img = readdirSync(join(root, 'docs')).find((d) => d.startsWith(`${name}.`) && d.endsWith('.jpg'))
  if (!img || name.startsWith('fail-') || name.startsWith('slow-')) continue
  const expected = ExtractionResult.parse(JSON.parse(readFileSync(join(root, 'extractions', file), 'utf8')))
  const { result } = await ex.extract({
    pages: [{ mime: 'image/jpeg', data: new Uint8Array(readFileSync(join(root, 'docs', img))), originalName: img }],
    memberName: 'Test',
    locale: 'en',
  })
  const medName = expected.medicines.filter((m) =>
    result.medicines.some((r) => (r.brand ?? r.rawText).toLowerCase().includes((m.brand ?? '').toLowerCase())),
  ).length
  const dose = expected.medicines.filter(
    (m, i) =>
      parseDosePattern(result.medicines[i]?.dosePattern)?.normalized === parseDosePattern(m.dosePattern)?.normalized,
  ).length
  const tests = expected.tests.filter((t) =>
    result.tests.some(
      (r) =>
        r.rawName.toLowerCase() === t.rawName.toLowerCase() &&
        r.valueText.replace(/,/g, '') === t.valueText.replace(/,/g, ''),
    ),
  ).length
  rows.push(
    `| ${name} | ${result.documentType === expected.documentType ? '✓' : '✗'} | ${result.documentDate === expected.documentDate ? '✓' : '✗'} | ${pct(medName, expected.medicines.length)} | ${pct(dose, expected.medicines.length)} | ${pct(tests, expected.tests.length)} |`,
  )
  console.log(`✓ ${name}`)
}
writeFileSync(join(import.meta.dir, '../eval-report.md'), `# Extraction eval (${model})\n\n${rows.join('\n')}\n`)
console.log('wrote packages/ai/eval-report.md')
