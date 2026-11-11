import { readFileSync } from 'node:fs'
import { promptVersion } from './version'

/** Doctor share summary prompt (05 §7). */
export const SUMMARY_PROMPT = readFileSync(new URL('./summary.md', import.meta.url), 'utf8')
export const SUMMARY_PROMPT_VERSION = promptVersion(SUMMARY_PROMPT)
