import { readFileSync } from 'node:fs'

/** Versioned chat system prompt (05 §6.3); placeholders: {today}, {userName}, {membersList}. */
export const CHAT_PROMPT = readFileSync(new URL('./chat.md', import.meta.url), 'utf8')
