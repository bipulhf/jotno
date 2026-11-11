import { readFileSync } from 'node:fs'
import { promptVersion } from './version'

/** Versioned chat system prompt (05 §6.3); placeholders: {today}, {userName}, {membersList}. */
export const CHAT_PROMPT = readFileSync(new URL('./chat.md', import.meta.url), 'utf8')
export const CHAT_PROMPT_VERSION = promptVersion(CHAT_PROMPT)
