import { createHash } from 'node:crypto'

/** Short content hash of a prompt: changes whenever the prompt text changes, so usage and quality stats split by it. */
export function promptVersion(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 8)
}
