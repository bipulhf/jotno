import { readFileSync } from 'node:fs'
import { promptVersion } from './version'

/** Second look at unsure medicine lines, choosing from drug-register candidates. */
export const MEDICINE_PICK_PROMPT = readFileSync(new URL('./medicine-pick.md', import.meta.url), 'utf8')
export const MEDICINE_PICK_PROMPT_VERSION = promptVersion(MEDICINE_PICK_PROMPT)
