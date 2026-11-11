import { readFileSync } from 'node:fs'
import { promptVersion } from './version'

/** Reranking chat search hits with the small model. */
export const RERANK_PROMPT = readFileSync(new URL('./rerank.md', import.meta.url), 'utf8')
export const RERANK_PROMPT_VERSION = promptVersion(RERANK_PROMPT)
