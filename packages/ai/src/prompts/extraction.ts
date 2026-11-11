import { readFileSync } from 'node:fs'
import { promptVersion } from './version'

/** Extraction system prompt (05 §1.4). */
export const EXTRACTION_PROMPT = readFileSync(new URL('./extraction.md', import.meta.url), 'utf8')
export const EXTRACTION_PROMPT_VERSION = promptVersion(EXTRACTION_PROMPT)
