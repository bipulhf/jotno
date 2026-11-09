import { createHash, randomBytes } from 'node:crypto'

/** URL-safe random token. 32 bytes for sessions; 16 bytes (22 chars) for share/emergency links. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url')
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}
