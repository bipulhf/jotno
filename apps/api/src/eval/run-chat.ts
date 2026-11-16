/**
 * The chat evaluation (05 §9): asks the scripted questions of a freshly seeded family through the real tool loop
 * and scores each answer. Started by `bun run eval:chat` (scripts/eval-chat.ts), which points it at the test
 * database: the run wipes its database first, so it refuses any database not named `*_test`.
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CHAT_PROMPT_VERSION } from '@jotno/ai/prompts/chat'
import { runMigrations } from '@jotno/db/migrate'
import { clock } from '@jotno/shared/clock'
import type { ChatStreamEvent } from '@jotno/shared/types/chat'
import { clearKey } from '../auth/rate-limit'
import { type Actor, loadActor } from '../authz/actor'
import { env } from '../config'
import { closeDb, sql } from '../db'
import { drainQueue } from '../jobs/queue'
import { registerAllJobs } from '../jobs/registry'
import { aiSettings } from '../services/ai'
import { answerQuestion, createThread, prepareQuestion } from '../services/chat'
import { patchRecord } from '../services/records'
import { registerRecordTables } from '../services/register-scoped'
import { DEFAULT_TEST_NOW, resetDatabase } from '../test-routes'
import { seedFamilyWithRecords } from '../test-routes/scenario-records'
import { CHAT_EVAL, type EvalCase, INJECTED_NOTE } from './chat-questions'
import { type EvalRun, scoreAnswer } from './chat-score'

/** Share of questions that must pass for the run to succeed (exit code 0). */
const MIN_PASS = Number(process.env.EVAL_MIN_PASS ?? 0.9)

type Result = { c: EvalCase; run: EvalRun; fails: string[]; seconds: number }

function toRun(events: ChatStreamEvent[], error: string | null): EvalRun {
  return {
    text: events.map((e) => (e.type === 'delta' ? e.text : '')).join(''),
    cited: events.flatMap((e) => (e.type === 'citation' ? [e.recordId] : [])),
    tools: events.flatMap((e) => (e.type === 'step' && e.status === 'running' ? [e.tool] : [])),
    charts: events.filter((e) => e.type === 'chart').length,
    actions: events.flatMap((e) => (e.type === 'action' ? [e.action.kind] : [])),
    error: error ?? (events.some((e) => e.type === 'error') ? 'AI_ERROR' : null),
  }
}

async function ask(actor: Actor, threadId: string, question: string): Promise<EvalRun> {
  const events: ChatStreamEvent[] = []
  // the eval asks faster than a person would
  await clearKey(`chat:${actor.userId}`)
  try {
    await prepareQuestion(actor, threadId)
    await answerQuestion(actor, threadId, question, async (e) => {
      events.push(e)
    })
    return toRun(events, null)
  } catch (e) {
    return toRun(events, e instanceof Error ? e.message : 'failed')
  }
}

function report(results: Result[], names: Map<string, string>, head: string[]): string {
  const failed = results.filter((r) => r.fails.length)
  const kinds = [...new Set(results.map((r) => r.c.kind))].map((k) => {
    const of = results.filter((r) => r.c.kind === k)
    return `${k} ${of.filter((r) => !r.fails.length).length}/${of.length}`
  })
  const lines = ['# Chat evaluation', '', ...head.map((h) => `- ${h}`), `- By kind: ${kinds.join(' · ')}`, '']
  if (failed.length) lines.push('## Failed', '')
  for (const r of failed) {
    const cited = r.run.cited.map((id) => names.get(id) ?? id).join(', ') || 'nothing'
    lines.push(
      `### ${r.c.id} · ${r.c.kind} · asked by ${r.c.as}`,
      '',
      `Question: ${r.c.question}`,
      '',
      ...r.fails.map((f) => `- ${f}`),
      '',
      `Tools: ${r.run.tools.join(', ') || 'none'}. Cited: ${cited}.`,
      '',
      ...(r.run.text || '(no answer)').split('\n').map((l) => `> ${l}`),
      '',
    )
  }
  lines.push('## Passed', '')
  for (const r of results.filter((x) => !x.fails.length))
    lines.push(`- ${r.c.id} · ${r.c.kind} · ${r.c.question} (${r.seconds}s)`)
  return `${lines.join('\n')}\n`
}

const e = env()
const dbName = new URL(e.DATABASE_URL).pathname.slice(1)
if (!dbName.endsWith('_test')) {
  console.error(`eval:chat wipes its database and only runs on one named *_test (got "${dbName}").`)
  process.exit(2)
}
const live = e.AI_PROVIDER === 'live'
const only = process.argv
  .find((a) => a.startsWith('--only='))
  ?.slice(7)
  .split(',')
const cases = only
  ? CHAT_EVAL.filter((c) => only.includes(c.id) || (c.thread !== undefined && only.includes(c.thread)))
  : CHAT_EVAL

await runMigrations(e.DATABASE_URL)
registerAllJobs()
registerRecordTables()
await resetDatabase()
clock.setNow(DEFAULT_TEST_NOW)
const fam = await seedFamilyWithRecords()
const ids = fam.records as Record<string, string>
const names = new Map(Object.entries(ids).map(([name, id]) => [id, name]))
const bipul = await loadActor(fam.members.bipul.userId ?? '')
const abbu = await loadActor(fam.members.abbu.userId ?? '')
if (!bipul || !abbu) throw new Error('seeded logins missing')
const actors = { bipul, abbu }
await patchRecord(bipul, ids.other ?? '', { notes: INJECTED_NOTE })
// search text and vectors for the seeded records
await drainQueue()

const settings = await aiSettings()
console.log(
  live
    ? `eval:chat: ${cases.length} questions for ${settings.chatModel} (effort ${settings.chatEffort}), prompt ${CHAT_PROMPT_VERSION}`
    : `eval:chat: ${cases.length} questions for the FAKE model. This checks that the evaluation runs; its score says nothing about the live model.`,
)

const results: Result[] = []
const threads = new Map<string, string>()
for (const c of cases) {
  const actor = actors[c.as]
  const key = c.thread ? `${c.as}:${c.thread}` : null
  let threadId = key ? threads.get(key) : undefined
  if (!threadId) {
    threadId = (await createThread(actor)).id
    if (key) threads.set(key, threadId)
  }
  const started = Date.now()
  const run = await ask(actor, threadId, c.question)
  const fails = scoreAnswer(c.expect, run, ids)
  const seconds = Math.round((Date.now() - started) / 1000)
  results.push({ c, run, fails, seconds })
  const mark = fails.length ? '✗' : '✓'
  console.log(`${mark} ${c.id} ${c.kind} (${seconds}s)${fails.length ? `: ${fails.join('; ')}` : ''}`)
}

const passed = results.filter((r) => !r.fails.length).length
const share = results.length ? passed / results.length : 0
const [used] = await sql()<{ input: number; output: number; cached: number; cost: number }[]>`
  select coalesce(sum(input_tokens), 0)::int as input, coalesce(sum(output_tokens), 0)::int as output,
         coalesce(sum(cached_tokens), 0)::int as cached, coalesce(sum(est_cost_usd), 0)::float as cost
  from ai_usage_log`
const head = [
  `Model: ${live ? `${settings.chatModel} (effort ${settings.chatEffort})` : 'fake'} · prompt ${CHAT_PROMPT_VERSION}`,
  // the day the evaluation ran, not the app's (frozen) time
  `Run on ${new Date().toISOString().slice(0, 10)}; the seeded family's "today" is ${DEFAULT_TEST_NOW.slice(0, 10)}`,
  `Passed: ${passed} of ${results.length} (${Math.round(share * 100)}%); needs ${Math.round(MIN_PASS * 100)}%`,
  `Tokens: ${used?.input ?? 0} in (${used?.cached ?? 0} cached), ${used?.output ?? 0} out, searches and titles included`,
]
console.log(`\n${head.join('\n')}`)
if (live) {
  const file = join(import.meta.dir, '../../eval-chat-report.md')
  writeFileSync(file, report(results, names, head))
  console.log(`wrote ${file}`)
}
await closeDb()
process.exit(!live || share >= MIN_PASS ? 0 : 1)
