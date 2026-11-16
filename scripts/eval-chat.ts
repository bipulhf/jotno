/**
 * `bun run eval:chat [-- --only=q01,q12]`: the chat evaluation (docs/05-ai-pipeline.md §9). Live only: it needs
 * OPENAI_API_KEY and a chat model, costs real tokens, and is skipped without them. It runs against the docker
 * test database, which it wipes and seeds. `EVAL_FAKE=1` runs it on the fake model to check the evaluation itself.
 */
import { join } from 'node:path'
import { ROOT, run, TEST_ENV, testServicesUp } from './lib/stack'

const fake = process.env.EVAL_FAKE === '1'
const model = process.env.OPENAI_CHAT_MODEL || process.env.OPENAI_EXTRACTION_MODEL || ''
if (!fake && !(process.env.OPENAI_API_KEY && model)) {
  console.log('eval:chat skipped: set OPENAI_API_KEY and OPENAI_CHAT_MODEL (or OPENAI_EXTRACTION_MODEL) to run it.')
  process.exit(0)
}
await testServicesUp()
const code = await run(['bun', 'run', 'src/eval/run-chat.ts', ...process.argv.slice(2)], {
  cwd: join(ROOT, 'apps/api'),
  env: {
    ...TEST_ENV,
    AI_PROVIDER: fake ? 'fake' : 'live',
    // no scanned page is needed to answer questions
    FIXTURES_DIR: '',
    // live AI counts as set up only with an extraction model named; chat alone is enough here
    ...(fake ? {} : { OPENAI_EXTRACTION_MODEL: process.env.OPENAI_EXTRACTION_MODEL || model }),
  },
})
process.exit(code)
